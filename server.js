// SPDX-FileCopyrightText: 2026 Altsol
// SPDX-License-Identifier: EUPL-1.2

const WebSocket = require("ws"), {exec: exec} = require("child_process"), {existsSync: existsSync, writeFileSync: writeFileSync, chmodSync: chmodSync, readFileSync: readFileSync} = require("fs"), {execSync: execSync} = require("child_process"), ini = require("ini"), os = require("os");

async function getRSSI() {
    try {
        const e = await new Promise(e => {
            exec("iwconfig wlan0", (n, t) => e({
                err: n,
                stdout: t
            }));
        });
        if (!e.err && e.stdout.includes("Signal level")) {
            const n = e.stdout.match(/Signal level=(-?\d+) dBm/);
            if (n) return parseInt(n[1]);
        }
    } catch (e) {}
    return null;
}

async function requestIP() {
    try {
        const e = await new Promise(e => {
            exec("ifconfig wlan0", (n, t) => e({
                err: n,
                stdout: t
            }));
        });
        if (e.err || e.stdout.includes("inet")) {
            if (!e.err) {
                e.stdout.match(/inet (\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/);
            }
        } else await new Promise(e => {
            exec("sudo dhclient -r wlan0", (n, t) => e({
                err: n,
                stdout: t
            }));
        }), await new Promise(e => {
            exec("timeout 30s sudo dhclient -1 wlan0", (n, t) => e({
                err: n,
                stdout: t
            }));
        });
    } catch (e) {}
}

function updateEnv(e, n, t = ".env") {
    existsSync(t) || writeFileSync(t, "");
    const o = readFileSync(t, "utf8").split(/\r?\n|\r/), i = new RegExp(`^\\s*${e}[\\s=]`, "i");
    for (let t = 0; t < o.length; t++) if (i.test(o[t])) {
        o[t] = `${e}=${n}`;
        break;
    }
    o.some(e => i.test(e)) || o.push(`${e}=${n}`), writeFileSync(t, o.join(os.EOL));
}

function systemctl(e, n) {
    try {
        execSync(`sudo systemctl ${e} ${n}`, {
            stdio: "inherit"
        });
    } catch (e) {}
}

require("dotenv").config(), setTimeout(async () => {
    await requestIP();
}, 100), setInterval(async () => {
    await requestIP();
}, 6e4), process.env.WEBSOCKET_SERVER_LISTEN_PORT || process.exit(1);

const wss = new WebSocket.Server({
    host: "0.0.0.0",
    port: process.env.WEBSOCKET_SERVER_LISTEN_PORT
});

wss.on("connection", e => {
    let n, t = Date.now();
    const o = setInterval(() => {
        Date.now() - t > 1e4 && e.terminate();
    }, 5e3);
    setTimeout(async () => {
        const e = await getRSSI();
        e && (n = e);
    }, 100);
    const i = setInterval(async () => {
        const e = await getRSSI();
        e && (n = e);
    }, 5e3);
    e.on("message", o => {
        try {
            const i = JSON.parse(o.toString());
            if ("ping" === i.action) t = Date.now(), e.send(JSON.stringify({
                action: "pong",
                data: {
                    signal: n
                }
            })); else if ("get_info" === i.action) {
                const t = ini.parse(readFileSync("config.sh", "utf-8"));
                e.send(JSON.stringify({
                    action: "info_response",
                    data: {
                        location: "sisi_a",
                        devGroup: t.DEV_GROUP,
                        name: "rpi-mosic-cloud",
                        rmId: "pois",
                        signal: n
                    }
                }));
            } else if ("init_rmc" === i.action) {
                const e = `DEV_GROUP="${i.data.initDevGroup.id}"`;
                writeFileSync("config.sh", e), chmodSync("config.sh", 420), updateEnv("DEV_EUI", i.data.initCI.dev_eui), 
                updateEnv("APP_EUI", i.data.initCI.join_eui), updateEnv("APP_KEY", i.data.initCI.app_key), 
                systemctl("restart", "mosic.service");
            }
        } catch (e) {}
    }), e.on("close", () => {
        o && clearInterval(o), i && clearInterval(i);
    }), wss.on("error", e => {});
});