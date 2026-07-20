// SPDX-FileCopyrightText: 2026 Altsol
// SPDX-License-Identifier: EUPL-1.2

"use strict";

const fileSystem = require("fs");
const pathTools = require("path");
const jobScheduler = require("node-schedule");
const httpClient = require("axios");
const { spawn } = require("child_process");

require("dotenv").config();

const gatewayBlueprint = {
  crtlTemplates: {
    mosic: {
      id: "mosic",
      title: "mosic",
      devices: {
        1: "power_meter",
        23: "valve",
        5: "valve",
      }
    },
  },
  devTemplates: {
    valve: {
      id: "valve",
      title: "valve",
      type: "valve",
      role: "actuator",
      script: "valve.py",
      language: "python",
      files: ["valve"],
      options: ["uplink"],
    },
    power_meter: {
      id: "power_meter",
      title: "power_meter",
      type: "power_meter",
      role: "in",
      language: "python",
      defaultInterval: "10",
      files: ["battery_voltage", "power_consumption"],
      options: ["measure", "uplink"],
    },
  },
  settings: {
    format: "text",
    identifiers: {
      controller_config: "cc",
      action: "act",
      document: "rep",
      sync: "syn",
      sole: "sol",
      time: "n",
      config: "con",
      dot: ".",
      block: "__",
      comma: ",",
      measurement: "met",
      event: "e",
      act: "go",
      date: "da",
      init: "init",
      ping: "pin",
      on: "on",
      off: "off"
    },
    edge: {
      maxSize: "200",
      decimals: "2",
      retry: "600",
      uplink: "600",
      thres: "10",
      def: "mosic",
      delay: "10",
    },
  },
};

class WireCodec {
  constructor(rulesSchema) {
    this.rulesSchema = rulesSchema;
  }

  composeEnvelope(commandName, commandData, networkContext) {
    const envelope = {};

    if (commandName === "init") {
      const templateIdentifier =
        commandData.controllerTemplateCode ||
        this.rulesSchema.edge.def;

      envelope.payload =
        this.rulesSchema.identifiers[commandName] + templateIdentifier;
      return envelope;
    }

    if (commandName === "controller_config") {
      envelope.payload =
        this.rulesSchema.identifiers[commandName] +
        this.transformControllerLayout(commandData, networkContext);
    } else if (commandName === "action") {
      envelope.payload =
        this.rulesSchema.identifiers[commandName] +
        this.transformActionCollection(commandData, networkContext);
    }

    return envelope;
  }

  composeFragment(commandName, sampleRecord, deviceContext) {
    const fragment = {};

    if (commandName === "document") {
      fragment.payload = this.transformDeviceSample(
        sampleRecord,
        deviceContext,
        this.rulesSchema.identifiers.dot,
      );
    }

    return fragment;
  }

  toDatetimeSeconds(timestampMilliseconds) {
    return timestampMilliseconds
      ? Math.round(timestampMilliseconds / 1000)
      : "";
  }

  transformControllerLayout(layoutRequest, networkContext) {
    const { devices: requestedDevices, isPart: hasMoreParts } = layoutRequest;
    let encodedLayout = [];

    const eligibleDeviceIds = networkContext.cis.enum.filter((deviceId) =>
      requestedDevices.includes(deviceId),
    );

    for (const deviceId of eligibleDeviceIds) {
      if (networkContext.subnetworks.enum.includes(deviceId)) {
        continue;
      }

      const deviceDescription = networkContext.devs[deviceId];
      const directionDescription =
        deviceDescription.in ||
        deviceDescription.out ||
        deviceDescription.forward ||
        {};

      let configSequence = this.prefixValues(
        Object.values(directionDescription),
        this.rulesSchema.identifiers.config,
      );

      if (deviceDescription.io) {
        configSequence = [deviceDescription.io, ...configSequence];
      }

      encodedLayout = encodedLayout.concat(["_"], configSequence);
    }


    return encodedLayout.join("");
  }

  transformDeviceSample(sampleRecord, deviceContext, blockSeparator) {
    const valueType =
      deviceContext.direction === "in"
        ? "measurement"
        : deviceContext.direction === "actuator"
          ? "event"
          : null;

    const sampleTimestamp = Object.keys(sampleRecord)[0];
    const sampleValue = Object.values(sampleRecord)[0];

    return (
      blockSeparator +
      deviceContext.ordinal +
      this.rulesSchema.identifiers[valueType] +
      sampleValue +
      this.rulesSchema.identifiers.date +
      this.encodeRelativeTime(deviceContext.synchronizedAt, sampleTimestamp)
    );
  }

  transformActionCollection(actionRequest, networkContext) {
    const {
      events: actionEvents,
      type: actionType,
      isPart: hasMoreParts,
      timestamp: collectionTimestamp,
    } = actionRequest;

    let encodedActions = [];

    for (const actionEvent of actionEvents) {
      const targetDevice = actionEvent.device;
      const actionValue = this.rulesSchema.identifiers[actionEvent.value];
      const actionMarker = this.rulesSchema.identifiers[actionType];
      const targetIndex =
        actionRequest.index ??
        networkContext.cis.enum.indexOf(targetDevice.id);

      let encodedAction = [
        this.rulesSchema.identifiers.sole,
        ...this.joinRoute([targetIndex]),
      ];

      encodedAction = encodedAction.concat(
        this.prefixValues([actionValue], actionMarker),
      );

      encodedAction = encodedAction.concat(
        this.rulesSchema.identifiers.date,
        this.encodeRelativeTime(collectionTimestamp, actionEvent.timestamp),
      );

      encodedActions = encodedActions.concat(encodedAction);
    }

    if (collectionTimestamp) {
      encodedActions.unshift(this.encodeRelativeTime(collectionTimestamp));
    }

    return encodedActions.join("");
  }

  parseEnvelope(rawPayload, peerContext = {}) {
    const commandMarker = rawPayload[0];

    if (!commandMarker) {
      return -1;
    }

    const commandName = Object.keys(this.rulesSchema.identifiers).find(
      (identifierName) => this.rulesSchema.identifiers[identifierName] === commandMarker,
    );

    if (commandMarker === this.rulesSchema.identifiers.init) {
      return {
        segments: [[null, rawPayload.slice(1)]],
        commandName,
        hasContinuation: false,
      };
    }

    if (commandMarker === this.rulesSchema.identifiers.ping) {
      return {
        segments: [[peerContext.mcId ?? null, commandMarker]],
        commandName,
        hasContinuation: false,
      };
    }

    let payloadBody = rawPayload.slice(1);
    let hasContinuation = false;
    let parsedSegments = [];

    if (payloadBody.length === 0) {
      return {
        segments: parsedSegments,
        commandName,
        hasContinuation,
      };
    }

    if (payloadBody[0] === this.rulesSchema.identifiers.forward) {
      payloadBody = payloadBody.slice(1);
      parsedSegments = parsedSegments.concat(
        this.parseSegments(
          commandMarker,
          payloadBody,
          this.rulesSchema.identifiers.block,
        ),
      );
    } else {
      const forwardedSections = payloadBody
        .split(this.rulesSchema.identifiers.forward)
        .filter(Boolean);

      const primarySeparator =
        commandMarker === this.rulesSchema.identifiers.action
          ? this.rulesSchema.identifiers.block
          : this.rulesSchema.identifiers.dot;

      parsedSegments = parsedSegments.concat(
        this.parseSegments(
          commandMarker,
          forwardedSections[0] || "",
          primarySeparator,
        ),
      );

      if (forwardedSections[1]) {
        parsedSegments = parsedSegments.concat(
          this.parseSegments(
            commandMarker,
            forwardedSections[1],
            this.rulesSchema.identifiers.block,
          ),
        );
      }
    }

    return {
      segments: parsedSegments,
      commandName,
      hasContinuation,
    };
  }

  parseSegments(commandMarker, encodedSection, blockSeparator) {
    const decodedSegments = [];
    const encodedSegments = encodedSection.split(blockSeparator).filter(Boolean);
    let baseTimestamp = null;

    if (encodedSegments[0]?.length === 10) {
      baseTimestamp = encodedSegments.shift();
    }

    for (const encodedSegment of encodedSegments) {
      const decodedSegment = this.parseDeviceSegment(
        encodedSegment,
        commandMarker,
        baseTimestamp,
      );

      if (decodedSegment) {
        decodedSegments.push(decodedSegment);
      }
    }

    return decodedSegments;
  }

  parseDeviceSegment(encodedSegment, commandMarker, baseTimestamp) {
    let routeIdentifier;
    let segmentParts = [];
    let decodedValues = [];

    if (commandMarker === this.rulesSchema.identifiers.action) {
      segmentParts = encodedSegment.split(this.rulesSchema.identifiers.act);
      routeIdentifier = segmentParts[0];

      const actionData = segmentParts[1] || "";
      if (actionData.includes(this.rulesSchema.identifiers.date)) {
        const [actionValue, encodedDate] = actionData.split(
          this.rulesSchema.identifiers.date,
        );
        decodedValues[0] = actionValue;
        decodedValues[1] = this.refilesTimestamp(baseTimestamp, encodedDate);
      } else {
        decodedValues = segmentParts.slice(1);
      }
    }

    if (commandMarker === this.rulesSchema.identifiers.controller_config) {
      if (encodedSegment.includes(this.rulesSchema.identifiers.config)) {
        segmentParts = encodedSegment.split(
          this.rulesSchema.identifiers.config,
        );
        routeIdentifier = segmentParts[0];
        decodedValues = segmentParts.slice(1);
      } else {
        routeIdentifier = encodedSegment;
      }
    }

    if (commandMarker === this.rulesSchema.identifiers.document) {
      const measurementMarker = this.rulesSchema.identifiers.measurement;
      const eventMarker = this.rulesSchema.identifiers.event;
      const valueMarkerIndex = [...encodedSegment].findIndex(
        (character) =>
          character === measurementMarker || character === eventMarker,
      );

      if (valueMarkerIndex < 0) {
        return null;
      }

      routeIdentifier = encodedSegment.slice(0, valueMarkerIndex);
      const documentData = encodedSegment.slice(valueMarkerIndex + 1);
      if (documentData.includes(this.rulesSchema.identifiers.date)) {
        const [documentValue, encodedDate] = documentData.split(
          this.rulesSchema.identifiers.date,
        );
        decodedValues[0] = documentValue;
        decodedValues[1] = this.refilesTimestamp(baseTimestamp, encodedDate);
      } else {
        decodedValues = segmentParts.slice(1);
      }
    }

    return [routeIdentifier, decodedValues];
  }

  refilesTimestamp(baseTimestamp, encodedOffset) {
    if (encodedOffset) {
      const offsetSeconds = 60 * Number(encodedOffset);
      return 1000 * (Number(baseTimestamp) + offsetSeconds);
    }

    return 1000 * Number(baseTimestamp);
  }

  prefixValues(values, prefixMarker) {
    const prefixedValues = [];

    for (const value of values) {
      if (prefixMarker) {
        prefixedValues.push(prefixMarker);
      }
      prefixedValues.push(value);
    }

    return prefixedValues;
  }

  joinRoute(routeParts) {
    const encodedRoute = [];

    for (let routePosition = 0; routePosition < routeParts.length; routePosition += 1) {
      encodedRoute.push(routeParts[routePosition]);
      if (routePosition < routeParts.length - 1) {
        encodedRoute.push("_");
      }
    }

    return encodedRoute;
  }

  encodeRelativeTime(baseTimestamp, eventTimestamp) {
    const baseSeconds = Math.round(baseTimestamp / 1000);

    if (eventTimestamp) {
      const eventSeconds = Math.round(eventTimestamp / 1000);
      return Math.round((eventSeconds - baseSeconds) / 60);
    }

    return baseSeconds;
  }
}

class PayloadQueue {
  constructor(maximumPayloadLength, resolveTickNumber) {
    this.framesByTick = {};
    this.resolveTickNumber = resolveTickNumber;
    this.maximumPayloadLength = Number(maximumPayloadLength);
  }

  async readNextPayload() {
    const currentTick = this.resolveTickNumber();

    if (!this.containsTick(currentTick)) {
      return null;
    }

    const selectedFrames = this.takeFramesWithinLimit(
      this.maximumPayloadLength,
      currentTick,
    );

    if (selectedFrames.length < 2) {
      return null;
    }

    return selectedFrames.join("");
  }

  takeFramesWithinLimit(maximumLength, tickNumber) {
    const tickFrames = this.framesByTick[tickNumber] || [];

    if (this.measureTick(tickNumber) < maximumLength) {
      return tickFrames;
    }

    let accumulatedLength = 0;
    const selectedFrames = [];

    for (let frameIndex = 0; frameIndex < tickFrames.length; frameIndex += 1) {
      const candidateFrame = tickFrames[frameIndex];
      accumulatedLength += candidateFrame.length;

      if (accumulatedLength < maximumLength) {
        selectedFrames.push(candidateFrame);
        tickFrames.splice(frameIndex, 1);
        frameIndex -= 1;
      }
    }

    return selectedFrames;
  }

  appendFrame(frameText, tickNumber) {
    this.framesByTick[tickNumber] ||= [];
    this.framesByTick[tickNumber].push(frameText);
  }

  prependHeader(headerText, tickNumber) {
    this.framesByTick[tickNumber] ||= [];
    this.framesByTick[tickNumber].unshift(headerText);
  }

  async clearAll() {
    this.framesByTick = {};
  }

  containsTick(tickNumber) {
    return Boolean(this.framesByTick[tickNumber]?.length);
  }

  measureTick(tickNumber) {
    const tickFrames = this.framesByTick[tickNumber];

    if (!tickFrames?.length) {
      return 0;
    }

    if (tickFrames.length === 1) {
      return tickFrames[0].length;
    }

    return tickFrames.reduce(
      (combinedLength, frameText) => combinedLength + frameText.length,
      0,
    );
  }
}

class FieldNode {
  constructor(
    deviceKind,
    description,
    address,
    direction,
    parentNode,
    rulesSchema,
    runtimeOptions,
    resolveTickNumber,
    payloadQueue,
    wireFormat,
  ) {
    this.deviceKind = deviceKind;
    this.description = description;
    this.address = address;
    this.direction = direction;
    this.attributes = {};
    this.ordinal = -1;
    this.configsApplied = false;
    this.documentingActive = false;
    this.parentNode = parentNode;
    this.synchronizedAt = null;
    this.resolveTickNumber = resolveTickNumber;
    this.lastQueuedTick = 0;
    this.runtimeOptions = runtimeOptions;
    this.wireCodec = new WireCodec(rulesSchema);
    this.payloadQueue = payloadQueue;
    this.wireFormat = wireFormat;
    this.documentPath = pathTools.join(
      ".",
      "documents",
      `${description.title}_${address}.json`,
    );

    fileSystem.mkdirSync(pathTools.dirname(this.documentPath), { recursive: true });
    if (!fileSystem.existsSync(this.documentPath)) {
      fileSystem.writeFileSync(this.documentPath, "{}");
    }
  }

  /**
   * Function to align the node's clock with a given timestamp in milliseconds.
   * @param {*} datetimeMilliseconds 
   */
  alignClock(datetimeMilliseconds) {
    this.synchronizedAt = datetimeMilliseconds;
  }

  /**
   * Function to launch a worker process that executes a script in a specified language.
   * @param {*} address 
   * @param {*} scriptName 
   * @param {*} languageName 
   * @param {*} intervalValue 
   * @param {*} actionValue 
   */
  launchWorker(address, scriptName, languageName, intervalValue, actionValue) {
    if (!scriptName) {
      throw new Error("No script to call.");
    }

    const executablePath = `/usr/bin/${languageName}`;
    const scriptPath = pathTools.join(".", "scripts", scriptName);
    const workerArguments = ["-u", scriptPath];

    if (address) {
      workerArguments.push(String(address));
    }
    if (intervalValue) {
      workerArguments.push(String(intervalValue));
    }
    if (actionValue) {
      workerArguments.push(String(actionValue));
    }

    const workerProcess = spawn(executablePath, workerArguments);

    workerProcess.stdout.on("data", (workerOutput) => {
      this.acceptWorkerOutput(workerOutput);
    });

    workerProcess.stderr.on("data", () => {});
  }

  /**
   * Function to process the output from a worker process.
   * @param {*} workerOutput 
   */
  acceptWorkerOutput(workerOutput) {
    const normalizedValue = workerOutput.toString().trim();
    this.persistSample(normalizedValue);
  }

  /**
   * Function to persist a sample value to the node's document.
   * @param {*} sampleValue 
   */
  persistSample(sampleValue) {
    let normalizedSample = sampleValue;

    if (this.direction === "in") {
      if (this.description.files.length > 1) {
        normalizedSample = normalizedSample
          .split(this.wireCodec.rulesSchema.identifiers.comma)
          .map((soleValue) =>
            Number.parseFloat(soleValue).toFixed(
              this.wireCodec.rulesSchema.edge.decimals,
            ),
          )
          .join(this.wireCodec.rulesSchema.identifiers.comma);
      } else if (!Number.isNaN(Number.parseFloat(normalizedSample))) {
        normalizedSample = Number.parseFloat(normalizedSample).toFixed(
          this.wireCodec.rulesSchema.edge.decimals,
        );
      }
    }

    const newRecord = { [Date.now()]: normalizedSample };
    let existingRecords = {};

    try {
      existingRecords = JSON.parse(fileSystem.readFileSync(this.documentPath));
    } catch {
      existingRecords = {};
    }

    fileSystem.writeFileSync(
      this.documentPath,
      JSON.stringify({ ...existingRecords, ...newRecord }),
    );
  }

  /**
   * Function to gather samples from the node's document starting from a specific index.
   * @param {*} startingIndex 
   * @param {*} skipQueueWrite 
   */
  gatherSamples(startingIndex, skipQueueWrite) {  
    let totalRecordCount = -1;
    const unreadRecords = [];

    try {
      const filesdRecords = JSON.parse(fileSystem.readFileSync(this.documentPath));
      const recordTimestamps = Object.keys(filesdRecords);
      totalRecordCount = recordTimestamps.length;

      for (const recordTimestamp of recordTimestamps.slice(startingIndex)) {
        unreadRecords.push({
          [recordTimestamp]: filesdRecords[recordTimestamp],
        });
      }
    } catch {
      totalRecordCount = startingIndex;
    }

    if (skipQueueWrite) {
      return totalRecordCount;
    }

    if (unreadRecords.length === 0) {
      return startingIndex;
    }

    let selectedRecord = unreadRecords[unreadRecords.length - 1];

    return this.enqueueSample(selectedRecord)
      ? totalRecordCount
      : startingIndex;
  }

  /**
   * Function to enqueue a sample record for transmission.
   * @param {*} sampleRecord 
   * @returns 
   */
  enqueueSample(sampleRecord) {
    const currentTick = this.resolveTickNumber();
    const encodedFrame = this.wireCodec.composeFragment(
      "document",
      sampleRecord,
      this,
    ).payload;
    const queuedLength = this.payloadQueue.measureTick(currentTick);

    if (
      encodedFrame.length + queuedLength >=
      Number(this.wireCodec.rulesSchema.edge.maxSize)
    ) {
      return false;
    }

    if (currentTick > this.lastQueuedTick || this.lastQueuedTick === 0) {
      this.payloadQueue.appendFrame(encodedFrame, currentTick);
      this.lastQueuedTick = currentTick;
      return true;
    }

    return false;
  }

  /**
   * Function to assign a value to a specific attribute of the node.
   * @param {*} attributeName 
   * @param {*} attributeValue 
   */
  assignAttribute(attributeName, attributeValue) {
    this.attributes[attributeName] = attributeValue;
  }

  /**
   * Function to apply configuration values to the node's attributes.
   * @param {*} configValues 
   */
  applyConfigs(configValues) {
    const attributeNames = this.description.options;

    if (configValues.length !== attributeNames.length) {
      return;
    }

    for (
      let attributeIndex = 0;
      attributeIndex < configValues.length;
      attributeIndex += 1
    ) {
      this.assignAttribute(
        attributeNames[attributeIndex],
        configValues[attributeIndex],
      );
    }

    this.configsApplied = true;
  }

  /**
   * Function to execute an action on the node.
   * @param {*} actionValue 
   */
  executeAction(actionValue) {
    this.launchWorker(
      this.address,
      this.description.script,
      this.description.language,
      0,
      actionValue,
    );
  }

  /**
   * Function to begin documenting the node's data by launching a worker and scheduling sample gathering.
   */
  beginDocumenting() {
    this.documentingActive = true;

    if (this.direction === "in") {
      this.launchWorker(
        this.address,
        this.description.script,
        this.description.language,
        this.attributes.uplink,
      );
    }

    setTimeout(() => {
      let consumedRecordCount = this.gatherSamples(0, true);

      setInterval(() => {
        consumedRecordCount = this.gatherSamples(consumedRecordCount, false);
      }, 1000 * Number(this.attributes.uplink));
    }, 100);
  }
}

const deviceEuiBytes = Buffer.from(process.env.DEV_EUI || "", "hex").reverse();
const applicationEuiBytes = Buffer.from(
  process.env.APP_EUI || "",
  "hex",
).reverse();
const applicationKeyBytes = Buffer.from(process.env.APP_KEY || "", "hex");

class EdgeCoordinator {
  constructor(templateIdentifier) {
    const RadioDriver = require("./radiolib-napi/RadiolibIndexSingleCore");

    this.templateIdentifier = templateIdentifier;
    this.radioDriver = new RadioDriver(true);
    this.nodeRegistry = {};
    this.groupCatalog = {};
    this.descriptionCatalog = {};
    this.pendingConfigurationSegments = [];
    this.functionStarted = false;
    this.radioProcess = null;
    this.currentDatetime = null;
    this.tickNumber = 0;
    this.pendingUplinkTimer = 0;
    this.wireCodec = new WireCodec({});
    this.wireFormat = "text";
    this.runtimeOptions = {
      serviceRoot: "http://localhost",
      bundledConfiguration: gatewayBlueprint
    };
    this.awaitingInitializationReply = false;
  }

  /**
   * Function to begin documenting data for a list of nodes.
   * @param {*} nodes 
   */
  beginNodeDocuments(nodes) {
    for (const node of nodes) {
      node.beginDocumenting();
    }
  }

  /**
   * Function to begin the radio loop for transmitting data at a specified interval.
   * @param {*} intervalSeconds 
   */
  beginRadioLoop(intervalSeconds) {
    setInterval(async () => {
      const outgoingPayload = await this.payloadQueue.readNextPayload();

      if (outgoingPayload !== null) {
        this.radioDriver.sendUplink(outgoingPayload, () => {
          this.advanceTickClock();
        });
      }

      this.advanceTickClock();
    }, 1000 * Number(intervalSeconds));
  }

  /**
   * Function to advance the tick clock, synchronize nodes, and prepend a tick header to the payload queue.
   */
  advanceTickClock() {
    this.incrementTick();
    const synchronizedDatetime = this.synchronizeNodes();
    this.prependTickHeader("document", synchronizedDatetime);
  }

  /**
   * Function to increment the tick number.
   * @returns 
   */
  synchronizeNodes() {
    this.currentDatetime = Date.now();

    for (const node of Object.values(this.nodeRegistry)) {
      node.alignClock(this.currentDatetime);
    }

    return this.currentDatetime;
  }

  /**
   * Function to initialize the gateway with a specific group definition.
   * @param {*} groupDefinition 
   */
  async initializeGateway(groupDefinition) {
    await this.importConfiguration();

    this.resolveTickNumber = () => this.tickNumber;
    const selectedGroup =
      groupDefinition || this.groupCatalog[this.templateIdentifier];

    if (!selectedGroup) {
      throw new Error(
        `Device group "${this.templateIdentifier}" was not found in the configuration.`,
      );
    }

    this.configureRadio(
      applicationEuiBytes,
      deviceEuiBytes,
      applicationKeyBytes,
    );

    this.payloadQueue = new PayloadQueue(
      this.wireCodec.rulesSchema.edge.maxSize,
      this.resolveTickNumber,
    );

    this.createNodes(selectedGroup);

    this.awaitingInitializationReply = true;
    this.sendInitialization();
  }

  /**
   * Function to create nodes based on a group definition.
   * @param {*} groupDefinition 
   */
  createNodes(groupDefinition) {
    for (const deviceAddress of Object.keys(groupDefinition.devices)) {
      const deviceKind = groupDefinition.devices[deviceAddress];
      const description = this.descriptionCatalog[deviceKind];

      if (!description) {
        throw new Error(`Missing description for device type "${deviceKind}".`);
      }

      this.nodeRegistry[deviceAddress] = new FieldNode(
        deviceKind,
        description,
        deviceAddress,
        description.role,
        null,
        this.wireCodec.rulesSchema,
        this.runtimeOptions,
        this.resolveTickNumber,
        this.payloadQueue,
        this.wireFormat,
      );
    }
  }

  /**
   * Function to send an initialization command to the gateway.
   */
  sendInitialization() {
    const envelope = this.wireCodec.composeEnvelope(
      "init",
      { controllerTemplateCode: this.templateIdentifier },
      null,
    );

    this.transmitImmediately(envelope);
  }

  /**
   * Function to configure the radio with OTAA keys.
   * @param {*} applicationEui 
   * @param {*} deviceEui 
   * @param {*} applicationKey 
   */
  configureRadio(applicationEui, deviceEui, applicationKey) {
    this.radioDriver.setOTAAKeys(applicationEui, deviceEui, applicationKey);

    this.radioDriver.setEvTxcompleteEventCallback((downlinkPayload) => {
      if (downlinkPayload) {
        this.awaitingInitializationReply = false;
        this.processDownlink(downlinkPayload);
        return;
      }

      if (this.awaitingInitializationReply) {
        setTimeout(() => {
          this.sendInitialization();
        }, 1000 * Number(this.wireCodec.rulesSchema.edge.retry));
      }
    });

    this.radioDriver.start();
  }

  /**
   * Function to transmit an envelope immediately.
   * @param {*} envelope 
   */
  async transmitImmediately(envelope) {
    this.payloadQueue.currentText = envelope.payload;
    this.radioDriver.sendUplink(envelope.payload);
  }

  /**
   * Function to process a downlink message received from the gateway.
   * @param {*} rawDownlink 
   */
  processDownlink(rawDownlink) {
    const decodedText = Buffer.from(rawDownlink).toString();
    const commandMarker = decodedText[0];
    const decodedEnvelope = this.wireCodec.parseEnvelope(decodedText, {});

    if (
      commandMarker ===
      this.wireCodec.rulesSchema.identifiers.controller_config
    ) {
      this.acceptConfiguration(decodedEnvelope);
      void this.launchFunction();
    } else if (
      commandMarker === this.wireCodec.rulesSchema.identifiers.action
    ) {
      this.acceptActions(decodedEnvelope);
    }
  }

  /**
   * Function to accept and apply configuration from a decoded envelope.
   * @param {*} decodedEnvelope 
   * @returns 
   */
  acceptConfiguration(decodedEnvelope) {
    let receivedSegments = decodedEnvelope.segments;

    if (!receivedSegments) {
      return;
    }

    if (this.pendingConfigurationSegments.length) {
      receivedSegments = this.pendingConfigurationSegments.concat(
        receivedSegments,
      );
      this.pendingConfigurationSegments = [];
    }

    if (receivedSegments.length === 0) {
      return;
    }

    const validSegments = receivedSegments.filter(
      ([routeIdentifier]) => !Number.isNaN(Number(routeIdentifier)),
    );

    this.applyFunction(validSegments);
    this.runtimeOptions.bundledConfiguration.op = validSegments;
  }

  /**
   * Function to accept and apply actions from a decoded envelope.
   * @param {*} decodedEnvelope 
   */
  acceptActions(decodedEnvelope) {
    if (decodedEnvelope.segments) {
      this.dispatchActions(decodedEnvelope.segments);
    }
  }

  /**
   * Function to apply configuration to nodes based on function segments.
   * @param {*} functionSegments 
   */
  applyFunction(functionSegments) {
    let assignedIndex = 0;

    for (const functionSegment of functionSegments || []) {
      const routeIdentifier = functionSegment[0];

      if (
        routeIdentifier === undefined ||
        Number.isNaN(Number(routeIdentifier))
      ) {
        continue;
      }

      const selectedNode = this.assignNodeIndex(
        routeIdentifier,
        assignedIndex,
      );

      if (selectedNode) {
        const configValues = functionSegment[1];
        if (configValues && !selectedNode.parentNode) {
          selectedNode.applyConfigs(configValues);
        }
      }

      assignedIndex += 1;
    }
  }

  /**
   * Function to dispatch actions to nodes based on action segments.
   * @param {*} actionSegments 
   */
  dispatchActions(actionSegments) {
    for (const actionSegment of actionSegments) {
      const routeIdentifier = actionSegment[0];
      const selectedNode = this.findNodeByIndex(routeIdentifier);

      if (!selectedNode) {
        continue;
      }

      const [actionValue, scheduledTimestamp] = actionSegment[1];
      const currentTimestamp = Date.now();
      const allowedDelaySeconds = Number(
        this.wireCodec.rulesSchema.edge.thres,
      );

      if (scheduledTimestamp) {
        const actionAge = currentTimestamp - scheduledTimestamp;

        if (
          actionAge > 0 &&
          actionAge < 1000 * allowedDelaySeconds
        ) {
          selectedNode.executeAction(actionValue);
        } else if (actionAge < 0) {
          this.scheduleAt(new Date(scheduledTimestamp), () => {
            selectedNode.executeAction(actionValue);
          });
        }
      } else {
        selectedNode.executeAction(actionValue);
      }
    }
  }

  /**
   * Function to launch the main function of the edge coordinator, starting the radio loop and advancing the tick clock.
   * @returns 
   */
  async launchFunction() {
    if (this.functionStarted) {
      return true;
    }

    this.functionStarted = true;
    this.advanceTickClock();

    const configuredNodes = Object.values(this.nodeRegistry).filter(
      (node) => node.configsApplied,
    );
    const uplinkInterval = this.chooseUplinkInterval(configuredNodes);

    setTimeout(() => {
      this.beginRadioLoop(uplinkInterval);
    }, 300);

    return true;
  }

  /**
   * Function to choose the uplink interval based on the configured nodes.
   * @param {*} nodes 
   * @returns 
   */
  chooseUplinkInterval(nodes) {
    const fallbackInterval = Number(
      this.wireCodec.rulesSchema.edge.uplink,
    );

    if (!Array.isArray(nodes) || nodes.length === 0) {
      return fallbackInterval;
    }

    const validIntervals = nodes
      .map((node) => {
        const numericInterval = Number(node?.attributes?.uplink);
        return Number.isFinite(numericInterval)
          ? { node, intervalSeconds: numericInterval }
          : null;
      })
      .filter(Boolean);

    if (validIntervals.length === 0) {
      return fallbackInterval;
    }

    return validIntervals.reduce((shortestEntry, currentEntry) =>
      shortestEntry.intervalSeconds <= currentEntry.intervalSeconds
        ? shortestEntry
        : currentEntry,
    ).intervalSeconds;
  }

  /**
   * Function to assign an index to a node based on its device address.
   * @param {*} deviceAddress 
   * @param {*} assignedIndex 
   * @returns 
   */
  assignNodeIndex(deviceAddress, assignedIndex) {
    const selectedNode = this.nodeRegistry[deviceAddress];

    if (!selectedNode) {
      return false;
    }

    selectedNode.ordinal = assignedIndex;
    return selectedNode;
  }

  /**
   * Function to find a node by its assigned index.
   * @param {*} targetIndex 
   * @returns 
   */
  findNodeByIndex(targetIndex) {
    return (
      Object.values(this.nodeRegistry).find(
        (node) => node.ordinal == targetIndex,
      ) || false
    );
  }

  /**
   * Function to increment the tick number and clear the payload queue if it reaches 100.
   */
  incrementTick() {
    if (this.tickNumber === 100) {
      void this.payloadQueue.clearAll();
      this.tickNumber = 0;

      for (const node of Object.values(this.nodeRegistry)) {
        node.lastQueuedTick = 0;
      }
    }

    this.tickNumber += 1;
  }

  /**
   * Function to prepend a tick header to the payload queue.
   * @param {*} commandName 
   * @param {*} datetimeMilliseconds 
   */
  prependTickHeader(commandName, datetimeMilliseconds) {
    const documentMarker = this.wireCodec.rulesSchema.identifiers.document;
    const headerText = datetimeMilliseconds
      ? documentMarker + Math.round(datetimeMilliseconds / 1000)
      : documentMarker;

    this.payloadQueue.prependHeader(headerText, this.tickNumber);
  }

  /**
   * Function to import configuration from the runtime options and populate the group catalog, description catalog, and rules schema.
   */
  async importConfiguration() {
    try {

      const bundledConfiguration = this.runtimeOptions.bundledConfiguration;

      if (!bundledConfiguration?.crtlTemplates) {
        throw new Error("Local device groups cannot be fetched.");
      }
      if (!bundledConfiguration?.devTemplates) {
        throw new Error("Local device descriptions cannot be fetched.");
      }
      if (!bundledConfiguration?.settings) {
        throw new Error("Local rules settings cannot be fetched.");
      }

      this.groupCatalog = bundledConfiguration.crtlTemplates;
      this.descriptionCatalog = bundledConfiguration.devTemplates;
      this.wireCodec.rulesSchema = bundledConfiguration.settings;
    } catch (configurationError) {
      throw new Error(
        "Edge coordinator cannot be initialized because configuration is missing.",
        { cause: configurationError },
      );
    }
  }

  /**
   * Function to stop the gateway by shutting down the radio driver and exiting the process.
   */
  async stopGateway() {
    this.radioDriver.shutdown();
    process.exit(0);
  }

  scheduleAt(executionDate, callback) {
    jobScheduler.scheduleJob(executionDate, async () => {
      callback();
    });
  }
}

const selectedTemplateIdentifier =
  process.env.CONTROLLER_TEMPLATE_CODE ||
  Object.keys(gatewayBlueprint.crtlTemplates)[0];
const edgeCoordinator = new EdgeCoordinator(selectedTemplateIdentifier);

void edgeCoordinator.initializeGateway();

process.on("SIGINT", () => {
  void edgeCoordinator.stopGateway();
});
