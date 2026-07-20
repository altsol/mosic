const radiolib = require("./build/Release/radiolib");

class RadiolibIndexSingleCore {
    constructor(e = false) {
        this.hasActiveSend = false;
        this.evJoiningEventCallback = () => {
            console.log("[RadiolibIndexSingleCore] Device is joining the network.");
        };
        this.evJoinedEventCallback = () => {
            console.log("[RadiolibIndexSingleCore] Device successfully joined the network.");
        };
        this.evJoinedFailedEventCallback = () => {
            console.log("[RadiolibIndexSingleCore] Join process failed.");
        };
        this.evTxcompleteEventCallback = e => {
            if (!e) console.log("[RadiolibIndexSingleCore] Received ack."); else console.log("[RadiolibIndexSingleCore] Received downlink: ", e);
        };
        radiolib.setOnEventCallback(({event: e, payload: i}) => {
            console.log("[RadiolibIndexSingleCore] event:", e);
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
        });
        this.debug = e;
    }
    setOTAAKeys(e, i, l) {
        radiolib.setOTAAKeys(e, i, l);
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
    start() {
        radiolib.start();
    }
    sendUplink(e, i = null, l = 1, n = false) {
        if (this.hasActiveSend) {
            console.error("[RadiolibIndexSingleCore] --- WARNING: sendUplink: Another active send exists!");
            return;
        }
        this._sendUplink(e, l, n);
        if (i) i();
    }
    shutdown() {
        console.log("[RadiolibIndexSingleCore] shutdown RadioLib");
        radiolib.shutdown();
        this.hasActiveSend = false;
    }
    _sendUplink(e, i = 1, l = false) {
        if (!Buffer.isBuffer(e)) {
            e = Buffer.from(e);
        }
        radiolib.sendUplink(e, i, l);
        console.log("[RadiolibIndexSingleCore] Uplink queued: ", e);
    }
}

module.exports = RadiolibIndexSingleCore;