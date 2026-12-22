// Room Chat by Shubham Moond. Run: node server.js
const http = require("http"), os = require("os");
const rooms = new Map();
const PORT = process.env.PORT || 3000;

const page = `<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Room Chat by Shubham Moond</title>
<style>
body{margin:0;font:16px system-ui;background:#eeeafd;color:#21163f}
main{max-width:640px;margin:auto;padding:16px}
h1{color:#5b2be0;text-align:center}
input,button{font:inherit;padding:12px;border-radius:14px;border:1px solid #dcd4f5;box-sizing:border-box}
button{background:linear-gradient(120deg,#5b2be0,#c0248a);color:#fff;border:0;font-weight:700}
#join{display:flex;flex-direction:column;gap:12px}
#log{height:60vh;overflow-y:auto}
.m{background:#fff;border-radius:18px;padding:9px 14px;margin:8px 0;overflow-wrap:anywhere}
#send{display:flex;gap:8px}#text{flex:1;min-width:0}[hidden]{display:none!important}
</style>
<main><h1>Room Chat by Shubham Moond</h1>
<form id="join"><input id="name" placeholder="Your name" maxlength="30" required>
<input id="code" placeholder="Room code" maxlength="20" required><button>Join room</button></form>
<section id="chat" hidden><p id="title"></p><div id="log"></div>
<form id="send"><input id="text" placeholder="Type a message" maxlength="500" autocomplete="off" required><button>Send</button></form></section></main>
<script>
const $=id=>document.getElementById(id);let room,who;
$("join").onsubmit=e=>{e.preventDefault();
 who=$("name").value.trim();room=$("code").value.trim().toUpperCase();if(!who||!room)return;
 $("join").hidden=true;$("chat").hidden=false;$("title").textContent="Room "+room;
 const es=new EventSource("/events?room="+encodeURIComponent(room));
 es.onopen=()=>$("log").replaceChildren();
 es.onmessage=ev=>{const m=JSON.parse(ev.data),d=document.createElement("div");
  d.className="m";d.textContent=m.name+": "+m.text;$("log").append(d);$("log").scrollTop=$("log").scrollHeight};
};
$("send").onsubmit=async e=>{e.preventDefault();const text=$("text").value.trim();if(!text)return;
 try{const r=await fetch("/send",{method:"POST",body:JSON.stringify({room,name:who,text})});
 if(r.ok)$("text").value="";else alert("Message not sent")}catch(x){alert("Message not sent")}};
</script>`;

const get = id => rooms.get(id) || rooms.set(id, { history: [], clients: new Set() }).get(id);

http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/events") {
    const room = get((url.searchParams.get("room") || "").slice(0, 40));
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    res.write(":ok\n\n");
    room.history.forEach(m => res.write("data: " + m + "\n\n"));
    room.clients.add(res);
    req.on("close", () => room.clients.delete(res));
  } else if (url.pathname === "/send" && req.method === "POST") {
    let body = "";
    req.on("data", c => { body += c; if (body.length > 5000) req.destroy(); });
    req.on("end", () => {
      try {
        const d = JSON.parse(body);
        const room = get(String(d.room).slice(0, 40));
        const msg = JSON.stringify({ name: String(d.name).slice(0, 30), text: String(d.text).slice(0, 500) });
        room.history.push(msg);
        if (room.history.length > 100) room.history.shift();
        room.clients.forEach(c => c.write("data: " + msg + "\n\n"));
        res.end("ok");
      } catch { res.writeHead(400).end(); }
    });
  } else {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(page);
  }
}).listen(PORT, "0.0.0.0", () => {
  console.log("Open on this computer: http://localhost:" + PORT);
  Object.values(os.networkInterfaces()).flat()
    .filter(i => i.family === "IPv4" && !i.internal)
    .forEach(i => console.log("Others on your network: http://" + i.address + ":" + PORT));
});
