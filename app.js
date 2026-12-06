const tabs=[...document.querySelectorAll(".tab")];
const panels=[...document.querySelectorAll(".panel")];
function showTab(name){tabs.forEach(t=>t.classList.toggle("active",t.dataset.tab===name));panels.forEach(p=>p.classList.toggle("active",p.id===name));window.scrollTo({top:0,behavior:"smooth"});}
tabs.forEach(t=>t.addEventListener("click",()=>showTab(t.dataset.tab)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showTab(b.dataset.go)));
const toast=document.getElementById("toast");
function message(text){toast.textContent=text;toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),3200);}
async function enableNotifications(){
  if(!("Notification" in window)){message("Este navegador não suporta notificações.");return;}
  if(!("serviceWorker" in navigator)){message("As notificações precisam de um navegador compatível.");return;}
  if(location.protocol!=="https:" && location.hostname!=="localhost"){message("Para notificações, a aplicação tem de estar publicada em HTTPS.");return;}
  try{
    await navigator.serviceWorker.register("./sw.js");
    const permission=await Notification.requestPermission();
    if(permission==="granted"){message("Permissão concedida. Os alertas de golos serão ativados quando ligarmos o serviço de notificações.");}
    else{message("As notificações não foram autorizadas.");}
  }catch(e){message("Não foi possível preparar as notificações neste endereço.");}
}
document.getElementById("notifyBtn").addEventListener("click",enableNotifications);
document.getElementById("quickNotify").addEventListener("click",enableNotifications);
document.querySelectorAll(".filter").forEach(f=>f.addEventListener("click",()=>{document.querySelectorAll(".filter").forEach(x=>x.classList.remove("active"));f.classList.add("active");message("Os filtros serão ligados ao calendário real na próxima fase.");}));
if("serviceWorker" in navigator && location.protocol==="https:"){navigator.serviceWorker.register("./sw.js").catch(()=>{});}
