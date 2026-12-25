"""Run with Python Playwright and Chromium. Pass a deployment URL as argv[1]."""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=b.new_page()
    page.goto(sys.argv[1])
    print(page.title(),flush=True)
    page.wait_for_timeout(4000)
    print(page.locator('body').inner_text()[:160],flush=True)
    print(page.evaluate("""async()=>{
    let ready=0,cutoff=Infinity;const start=(await (await fetch('/api/matches')).json()).matches[0].seq
    return Promise.all(Array.from({length:50},()=>new Promise((resolve,reject)=>{
    let last=start-2,times=[]
    const ws=new WebSocket(location.origin.replace('http','ws')+'/ws?matchId=demo&since='+last)
    setTimeout(()=>reject(Error('timeout after '+last)),40000)
    ws.onerror=()=>reject(Error('connection'))
    ws.onmessage=e=>{let m=JSON.parse(e.data);if(m.type==="snapshot"&&++ready===50)cutoff=m.state.seq;if(m.type!='ball')return
    if(m.seq!==++last) reject(Error('gap'))
    if(last>cutoff) times.push(Date.now()-m.at)
    if(times.length===5){ws.close();resolve(Math.max(...times))}}
    }))).then(ms=>({clients:ms.length,maxMs:Math.max(...ms)}))
    }"""))
