// Snapshot of the deterministic weekly aggregates from database/portfolio.sql.
const late = [7,7,7,8,5,8,6,6,6,8,6,7];
function select(buttons,callback){
  const all=document.querySelectorAll(buttons);
  all.forEach(b=>b.onclick=()=>{
    all.forEach(item=>item.setAttribute('aria-pressed',String(item===b)));
    callback(b);
  });
}
select('[data-kind]',button=>{
  const kind=button.dataset.kind;
  document.querySelectorAll('article').forEach(a=>a.hidden=kind!=='all'&&a.dataset.type!==kind);
});
select('[data-weeks]',button=>{
  const weeks=Number(button.dataset.weeks);
  const tickets=weeks*30;
  const values=late.slice(-weeks);
  document.querySelector('#count').textContent=tickets+' tickets';
  document.querySelector('#period').textContent=weeks+' weeks';
  document.querySelector('#rate').textContent=(100*(1-values.reduce((a,b)=>a+b,0)/tickets)).toFixed(1)+'%';
  const bars=document.querySelector('#bars');
  bars.replaceChildren(...values.map((n,index)=>{
    const bar=document.createElement('i');
    bar.style.height=n*11+'%';
    bar.title='Week '+(13-weeks+index)+' · '+n+' late replies';
    return bar;
  }));
});
document.querySelector('[data-weeks]').click();
document.querySelector('.paws img').onerror=e=>e.target.hidden=true;
