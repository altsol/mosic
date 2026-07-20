const {parentPort: parentPort, workerData: workerData} = require("worker_threads");

const radiolib = require("./build/Release/radiolib");

class RadiolibIndexThread {
    constructor(e = false, s) {
        this.hasActiveSend = false;
        this.debug = e;
        this.parentPort = s;
        this.parentPort.on("message", e => this._handleMessage(e));
        radiolib.setOnEventCallback(({event: e, payload: s}) => {
            if (e === "EV_TXCOMPLETE") {
                this.hasActiveSend = false;
            }
            this.parentPort.postMessage({
                cmd: "event",
                params: {
                    event: e,
                    payload: s
                }
            });
        });
    }
    _handleMessage(e) {
        if (e.cmd === "setOTAAKeys") {
            this.setOTAAKeys(e.params.appEui, e.params.devEui, e.params.appKey);
        } else if (e.cmd === "start") {
            this.start();
        } else if (e.cmd === "sendUplink") {
            this.sendUplink(e.params.payload, e.params.port, e.params.confirm);
        } else if (e.cmd === "shutdown") {
            this.shutdown();
        }
    }
    setOTAAKeys(e, s, a) {
        radiolib.setOTAAKeys(e, s, a);
    }
    start() {
        radiolib.start();
    }
    sendUplink(e, s = 1, a = false) {
        if (this.hasActiveSend) {
            console.error("[RadiolibIndexThread] --- WARNING: sendUplink: Another active send exists!");
            return;
        }
        this.hasActiveSend = true;
        this._sendUplink(e, s, a);
        this.parentPort.postMessage({
            cmd: "sendUplink"
        });
    }
    shutdown() {
        console.log("[RadiolibIndexThread] shutdown RadioLib");
        radiolib.shutdown();
        this.hasActiveSend = false;
        this.parentPort.close();
    }
    _sendUplink(e, s = 1, a = false) {
        if (!Buffer.isBuffer(e)) {
            e = Buffer.from(e);
        }
        radiolib.sendUplink(e, s, a);
        console.log("[RadiolibIndexThread] Uplink queued: ", e);
    }
}

new RadiolibIndexThread(workerData.debug, parentPort);

module.exports = RadiolibIndexThread;