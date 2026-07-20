const {Worker: Worker} = require("worker_threads");

const path = require("path");

class RadiolibIndex {
    constructor(e = false) {
        this.radiolibThread = new Worker(path.resolve(__dirname, "RadiolibIndexThread.js"), {
            workerData: {
                debug: e
            }
        });
        this.debug = e;
        this.hasActiveSend = false;
        this.postSend = undefined;
        this.radiolibThread.on("message", e => {
            if (e.cmd === "event") {
                this._handleEvent(e.params.event, e.params.payload);
            } else if (e.cmd === "sendUplink") {
                if (this.hasActiveSend && this.postSend) {
                    this.postSend();
                }
            }
        });
        this.radiolibThread.on("error", e => {
            console.error("radiolib thread error:", e);
        });
        this.radiolibThread.on("exit", e => {
            console.log(`radiolib thread exited with code ${e}`);
        });
        this.evJoiningEventCallback = () => {
            console.log("[RadiolibIndex] Device is joining the network.");
        };
        this.evJoinedEventCallback = () => {
            console.log("[RadiolibIndex] Device successfully joined the network.");
        };
        this.evJoinedFailedEventCallback = () => {
            console.log("[RadiolibIndex] Join process failed.");
        };
        this.evTxcompleteEventCallback = e => {
            if (!e) console.log("[RadiolibIndex] Received ack."); else console.log("[RadiolibIndex] Received downlink: ", e);
        };
    }
    _handleEvent(e, i) {
        console.log("[RadiolibIndex] event:", e);
        if (e === "EV_JOINING") {
            this.evJoiningEventCallback();
        } else if (e === "EV_JOINED") {
            this.evJoinedEventCallback();
        } else if (e === "EV_JOIN_FAILED") {
            this.evJoinedFailedEventCallback();
        } else if (e === "EV_TXCOMPLETE") {
            this.hasActiveSend = false;
            this.evTxcompleteEventCallback(i);
        }
    }
    setEvJoiningEventCallback(e) {
        this.evJoiningEventCallback = e;
    }
    setEvJoinedEventCallback(e) {
        this.evJoinedEventCallback = e;
    }
    setEvJoinedFailedEventCallback(e) {
        this.evJoinedFailedEventCallback = e;
    }
    setEvTxcompleteEventCallback(e) {
        this.evTxcompleteEventCallback = e;
    }
    setOTAAKeys(e, i, s) {
        this.radiolibThread.postMessage({
            cmd: "setOTAAKeys",
            params: {
                appEui: e,
                devEui: i,
                appKey: s
            }
        });
    }
    start() {
        this.radiolibThread.postMessage({
            cmd: "start"
        });
    }
    sendUplink(e, i = null, s = 1, a = false) {
        if (this.hasActiveSend) {
            console.error("[RadiolibIndex] --- WARNING: sendUplink: Another active send exists!");
            return;
        }
        this.hasActiveSend = true;
        this.postSend = i;
        this.radiolibThread.postMessage({
            cmd: "sendUplink",
            params: {
                payload: e,
                port: s,
                confirm: a
            }
        });
    }
    shutdown() {
        this.radiolibThread.postMessage({
            cmd: "shutdown"
        });
        this.hasActiveSend = false;
    }
}

module.exports = RadiolibIndex;