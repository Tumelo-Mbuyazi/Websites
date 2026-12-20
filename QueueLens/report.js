const el=id=>document.getElementById(id);
let data=[],rows=[];
const sum=(list,key)=>list.reduce((n,x)=>n+x[key],0);
const percent=(a,b)=>(100*a/b).toFixed(1)+'%';
function report(){
  const scope=el('category').value;
  rows=data.filter(r=>r.week>12-Number(el('period').value)&&(!scope||r.category===scope));
  if(!rows.length)return;
  const count=sum(rows,'tickets'),late=sum(rows,'late');
  const stat=(name,value)=>'<div class="stat"><small>'+name+'</small><strong>'+value+'</strong></div>';
  const groups=[...new Set(rows.map(r=>r.category))].map(category=>{
    const group=rows.filter(r=>r.category===category);
    return {category,count:sum(group,'tickets'),late:sum(group,'late')};
  }).sort((a,b)=>b.late/b.count-a.late/a.count);
  const weeks=[...new Set(rows.map(r=>r.week))].sort((a,b)=>a-b);
  const worst=groups[0];
  el('output').innerHTML=`<section class="grid">
    ${stat('Tickets',count)}${stat('On time',percent(count-late,count))}${stat('Mean response',Math.round(sum(rows,'total_minutes')/count)+' min')}</section>
    <section class="box"><h2>Late replies by week</h2>
    <p>${late} of ${count} replies missed their target.</p>
    <div class="bars">${weeks.map(w=>{
      const n=sum(rows.filter(r=>r.week===w),'late');
      return '<div class="bar" style="height:'+Math.max(1,180*n/Math.max(1,...weeks.map(k=>sum(rows.filter(r=>r.week===k),'late'))))+'px"><span>W'+w+'</span><b>'+n+'</b></div>';
    }).join('')}</div></section>
    <section class="box"><h2>Queue breakdown</h2>
    <p>${worst.category} missed ${percent(worst.late,worst.count)} of its targets${groups.length>1?', the highest rate in this selection':''}.</p>
    <table><thead><tr><th>Queue</th><th>Tickets</th><th>Late</th><th>On time</th></tr></thead>
    <tbody>${groups.map(r=>'<tr><td>'+r.category+'</td><td>'+r.count+'</td><td>'+r.late+'</td><td>'+percent(r.count-r.late,r.count)+'</td></tr>').join('')}</tbody></table></section>`;
}
el('period').onchange=el('category').onchange=report;
el('export').onclick=()=>{
  const csv=['week,category,tickets,total_minutes,late',...rows.map(r=>[r.week,r.category,r.tickets,r.total_minutes,r.late].join(','))].join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download='queuelens.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
async function load(){
  try{
    data=await db('queue_metrics?select=*&order=week,category');
    if(data.length!==48||!data.every(r=>['Software','Hardware','Access','Network'].includes(r.category)&&[r.week,r.tickets,r.total_minutes,r.late].every(Number.isInteger)))throw Error();
    el('state').textContent='Connected to PostgreSQL · 12 sample weeks';
    report();el('export').disabled=false;
  }catch{el('state').innerHTML='Report unavailable. <button>Retry</button>';el('state').querySelector('button').onclick=load;}
}
load();
