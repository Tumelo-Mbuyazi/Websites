"use strict";

// Start on each visit. Pause is a choice for the current page only.
function startPortraitOrbit() {
  const button = document.querySelector('#portrait-motion');
  const track = document.querySelector('.tool-track');
  if (!button || !track || !window.requestAnimationFrame) return;

  const portrait = track.closest('.visual');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let angle = 0;
  let previousTime = null;
  let frame = null;
  let paused = false;
  let inView = true;

  // Use elapsed time so the speed is independent of the screen refresh rate.
  // The icons counter-rotate by this same angle to keep their logos upright.
  function draw(time) {
    const elapsed = previousTime === null ? 0 : Math.min(time - previousTime, 100);
    previousTime = time;
    const lap = reduced.matches ? 24000 : 16000;
    angle = (angle + elapsed * 360 / lap) % 360;
    track.style.setProperty('--angle', angle + 'deg');
    frame = requestAnimationFrame(draw);
  }

  function sync() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    previousTime = null;
    if (!paused && inView && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function setPaused(value) {
    paused = value;
    portrait.classList.toggle('still', paused);
    const label = paused ? 'Resume orbit' : 'Pause orbit';
    button.setAttribute('aria-label', label);
    button.title = label;
    sync();
  }

  // CSS handles the orbit if scripts are unavailable. Hand it over once.
  track.classList.add('scripted');
  button.hidden = false;
  button.addEventListener('click', () => setPaused(!paused));
  setPaused(false);

  // Stop requesting frames when the portrait is off screen.
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pageshow', event => {
    if (event.persisted) setPaused(false);
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(portrait);
  }
}

startPortraitOrbit();

const $ = s=>document.querySelector(s);
const icon = id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const link = (url,label,cls="")=>`<a class="${cls}" href="${url}">${label} ${icon('up')}</a>`;
const trigger=(key,label,cls="")=>`<button type="button" class="${cls}" data-view="${key}">${label}</button>`;
const menu=$("#menu"),nav=$("#mainNav"),theme=$("#theme");
function toggleMenu(open){
 menu.setAttribute("aria-expanded",String(open));menu.setAttribute("aria-label",open?"Close menu":"Open menu");
 nav.classList.toggle("show",open);
}
menu.onclick=()=>toggleMenu(!nav.classList.contains("show"));
document.addEventListener("click",e=>{if(!menu.contains(e.target)) toggleMenu(false)});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&nav.classList.contains("show")){toggleMenu(false);menu.focus()}});
document.addEventListener("focusin",e=>{if(!e.target.closest(".bar"))toggleMenu(false)});
function themeLabel(){
 const light=document.documentElement.dataset.theme==="light";
 theme.setAttribute("aria-label",light?"Switch to dark mode":"Switch to light mode");
 $('meta[name="theme-color"]').content=light?"#f8fbfc":"#0a1017";
}
themeLabel();
theme.onclick=()=>{
 const mode=document.documentElement.dataset.theme==="light"?"dark":"light";
 document.documentElement.dataset.theme=mode;
 try{localStorage.setItem("tm-theme",mode)}catch{}
 themeLabel();
};

const scrollLinks=Array.from(nav.querySelectorAll("a"));
function active(){
 let index=0;
 scrollLinks.forEach((a,i)=>{if($(a.hash).getBoundingClientRect().top<=125)index=i});
 if($("#contact").getBoundingClientRect().top<innerHeight*.7)index=-1;
 scrollLinks.forEach((a,i)=>{if(i===index)a.setAttribute("aria-current","location");else a.removeAttribute("aria-current")});
}
let ticking=false;
addEventListener('scroll',()=>{if(!ticking){requestAnimationFrame(()=>{active();ticking=false});ticking=true}},{passive:true});
$("#filters").innerHTML=Object.entries(filters).map(([key,label])=>`<button data-kind="${key}" aria-pressed="false">${label}</button>`).join("");
const detail=$("#detail");
function picture(project){
 const {id,name,id:slug}=project;
 if(id==="FinLink")return `<div class="phones"><img loading="lazy" src="FinLink/insights.png" alt=""><img loading="lazy" src="FinLink/home.png" alt="FinLink home"><img loading="lazy" src="FinLink/goals.png" alt=""></div>`;
 return `<img width="1366" height="850" loading="lazy" src="${project.image||'docs/screenshots/1366-'+slug+'.jpg'}" alt="${name||id} preview">`;
}
function destinations(project){
 const {id,folder=id,code=rootCode+folder,extra,additional,action}=project;
 const demo=["FuelSure","LifeLink"].includes(id)?trigger(id,action):link(folder+"/",action);
 const extraLink=!extra?'':additional?link(additional,extra):trigger('order',extra);
 return `<div class="links">${demo}${extraLink}${link(code,id==='FinLink'||id==='LifeLink'?'Demo code':'GitHub','src')}</div>`;
}
$("#cards").innerHTML=projects.map((p,i)=>`<article class="card" data-groups="${p.groups}" data-id="${p.id}" hidden>
 <button class="cover ${p.id}" aria-label="View ${p.name||p.id} case study" data-view="case/${i}">${picture(p)}</button>
 <div class="cardbody"><small>${p.status}</small>
 <h3>${p.name||p.id}</h3>
 <p>${p.summary}</p><div class="tags">${p.tags.split(' / ').map(tag=>'<span>'+tag+'</span>').join('')}</div>
 <button class="case" data-view="case/${i}">Case study ${icon('up')}</button>
 ${destinations(p)}</div></article>`).join("");
const collection=Array.from($("#cards").children);
function choose(kind){
 if(!Object.hasOwn(filters,kind))kind="featured";
 let count=0;
 $("#filters").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(kind===b.dataset.kind)));
 collection.forEach((card,i)=>{
  const show=kind==="all"||kind==="featured"&&i<4||card.dataset.groups.split(" ").includes(kind);
  card.hidden=!show;
  if(show){card.style.setProperty('--n',Math.min(count,3));count++}
 });
 $("#filterStatus").textContent=`${count} projects shown`;
 $("#work-title").innerHTML=(kind==="featured"?"Featured projects":kind==="all"?"All projects":filters[kind])+'<span>.</span>';
 $("#expand").innerHTML=(kind==="all"?"Show featured":"View all projects")+" "+icon("up");
 $("#expand").dataset.kind=kind==="all"?"featured":"all";
 try{history.replaceState({...history.state,projects:kind},"")}catch{}
 active();
}
$("#work").addEventListener('click',e=>{
 const b=e.target.closest("[data-kind]");if(b){choose(b.dataset.kind)}
});
choose(history.state?.projects||"featured");
$("#posts").innerHTML=articles.map((a,i)=>`<button data-view="note/${i}"><small>${a.category}</small><strong>${a.title}</strong>${icon('up')}</button>`).join("");
function openDetail(title,kicker,content,setup){
 detail.innerHTML=`<form class="close" method="dialog"><button class="dismiss">Close</button></form><small>${kicker}</small><h2 id="detail-title">${title}</h2>${content}`;
 if(setup)setup();
 if(!detail.open)detail.showModal();
 detail.scrollTop=0;
 detail.querySelector('.dismiss').focus({preventScroll:true});
}
function showItem(key){
 const [type,num]=key.split('/');
 if(type==='case'){
   const p=projects[Number(num)];
   openDetail(p.name||p.id,p.status,`<div class="casepic ${p.id}">${picture(p)}</div>
    <small>${p.tags}</small><h3>The problem</h3><p>${p.problem}</p><h3>My approach</h3><p>${p.built}</p><h3>What to try</h3><p>${p.detail}</p>${destinations(p)}`);
 }else if(type==="note"){
   const a=articles[Number(num)];
   openDetail(a.title,a.category,a.paragraphs.map(s=>'<p>'+s+'</p>').join('')+link(a.link,a.label,"textlink"));
 }else if(type==="FuelSure"){
   openDetail("Fuel quote","FuelSure · Browser demo",`<p>Example pricing in rand. Change the values to recalculate.</p>
   <form class="fuel-form"><label>Litres<input type="number" min="0.01" max="1000" step="0.01" required value="20"></label>
   <label>Price per litre (R)<input type="number" min="0.01" max="1000" step="0.01" required value="22.50"></label>
   <label>Discount (R)<input type="number" min="0" max="1000000" step="0.01" required value="30"></label>
   <output aria-live="polite"></output><button type="reset">Reset example</button></form>`,()=>{
     const form=$(".fuel-form");
     const update=()=>{
       const [l,r,d]=Array.from(form.querySelectorAll("input"),i=>i.valueAsNumber);
       const total=Math.round(Math.round(l*100)*Math.round(r*100)/100)-Math.round(d*100);
       form.querySelector("output").textContent=!form.checkValidity()?"Check the quantities and prices.":total<0?"Discount exceeds the subtotal.":"Total  R"+(total/100).toFixed(2);
     };
     form.oninput=update;form.onreset=()=>setTimeout(update,0);form.onsubmit=e=>e.preventDefault();update();
   });
 }else{
   const farm=type==="order";
   const stages=farm?[
    ["Student","Choose two kilograms of tomatoes and send the order to the farmer.","Place order"],
    ["Farmer","The order is waiting in incoming orders.","Accept order"],
    ["Farmer","Pack the tomatoes and update their status.","Mark ready"],
    ["Student","Your order is ready for collection.","Start again"]
   ]:[
    ["Request received","A fictional hospital has submitted a request. A coordinator checks the required fields.","Check request"],
    ["Check availability","The requested quantity is greater than the recorded stock for this example.","Flag shortage"],
    ["Review required","The request goes to the designated coordinator. Record the handover and notify the requester.","Record handover"],
    ["Awaiting a decision","The requester can see who is handling the request. A coordinator must review the next action.","Start again"]
   ];
   openDetail(farm?"FarmLink order":"LifeLink workflow",farm?"Illustrative walkthrough":"Academic proposal",`<p>${farm?'A sample buyer and seller journey. No order is sent.':'An administrative example using fictional data. No live requests are processed.'}</p>
   <div class="stage" aria-live="polite"></div><button class="btn primary advance"></button>`,()=>{
    let step=0;
    function next(){
      const [heading,desc,action]=stages[step];
      $(".stage").innerHTML=`<small>Step ${step+1} of ${stages.length}</small><h3>${heading}</h3><p>${desc}</p>`;
      $(".advance").textContent=action;step=(step+1)%stages.length;
    }
    $(".advance").onclick=next; next();
   });
 }
}
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-view]");if(b)showItem(b.dataset.view);
});
$("[data-info]").onclick=()=>$("#privacy").showModal();
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{
 if(e.target!==d)return;
 const r=d.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
}));
$("[data-copy]").onclick=async e=>{
 const button=e.currentTarget, email=$(".email").href.slice(7);
 try{await navigator.clipboard.writeText(email);button.textContent="Copied";setTimeout(()=>button.textContent="Copy email",2000)}
 catch{window.prompt("Copy the email address",email)}
};

