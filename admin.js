(() => {
 const cfg=window.MYHD_CONFIG||{},$=id=>document.getElementById(id),msg=$("adminMessage"),dashMsg=$("dashboardMessage");
 if(!cfg.SUPABASE_URL||!cfg.SUPABASE_PUBLISHABLE_KEY){msg.textContent="تعذر الاتصال بقاعدة البيانات.";$("adminLoginBtn").disabled=true;return;}
 const db=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
 let cache={plans:[],orders:[],visits:[],visitors:[],coupons:[],offers:[],ads:[],customers:[],activity:[],customerSubs:[],support:[],contentRequests:[],loyalty:[],whatsapp:[]};
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const fmt=d=>d?new Date(d).toLocaleString("ar",{dateStyle:"short",timeStyle:"short"}):"—";
 const localIso=v=>v?new Date(v).toISOString():null;
 const showMessage=(s,bad=false)=>{dashMsg.textContent=s;dashMsg.style.color=bad?"#f39b9b":"var(--gold2)";};
 async function log(action,details=""){try{await db.from("admin_activity").insert({admin_id:(await db.auth.getUser()).data.user?.id||null,action,details});}catch(e){}}
 function switchTab(name){document.querySelectorAll(".admin-nav").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));document.querySelectorAll(".admin-tab").forEach(s=>s.classList.toggle("active",s.id==="tab-"+name));if(name==="visitors")renderVisitors();}
 async function verify(){
  const {data:{session}}=await db.auth.getSession();if(!session){showLogin();return;}
  const {data,error}=await db.rpc("is_admin");
  if(error||data!==true){await db.auth.signOut();msg.textContent="هذا الحساب غير مخوّل للإدارة.";showLogin();return;}
  $("adminLogin").hidden=true;$("dashboard").hidden=false;$("adminLogout").hidden=false;await loadDashboard();
 }
 function showLogin(){$("adminLogin").hidden=false;$("dashboard").hidden=true;$("adminLogout").hidden=true;}
 $("adminLoginBtn").onclick=async()=>{msg.textContent="جارٍ التحقق...";const {error}=await db.auth.signInWithPassword({email:$("adminEmail").value.trim(),password:$("adminPassword").value});if(error){msg.textContent="تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.";return;}await verify();};
 $("adminLogout").onclick=async()=>{await db.auth.signOut();showLogin();};
 $("refreshDashboard").onclick=loadDashboard;$("refreshVisitors").onclick=loadDashboard;
 document.querySelectorAll(".admin-nav").forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
 document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>switchTab(b.dataset.go));
 document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
 function setSelectOptions(){
  const opts=cache.plans.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join("");
  $("couponPlan").innerHTML='<option value="">كل الباقات</option>'+opts;
  $("offerPlan").innerHTML='<option value="">اختر الباقة</option>'+opts;
 }
 async function loadDashboard(){
  showMessage("جارٍ تحديث بيانات المتجر...");
  const [p,o,v,s,c,f,b,u,a,cs,sr,cr,lo,wa]=await Promise.all([
   db.from("subscriptions").select("*").order("sort_order").order("created_at",{ascending:false}),
   db.from("orders").select("*").order("created_at",{ascending:false}).limit(300),
   db.from("site_visits").select("id, page_path, visited_at, visitor_key").order("visited_at",{ascending:false}).limit(5000),
   db.from("visitor_sessions").select("*").order("last_seen",{ascending:false}).limit(300),
   db.from("coupon_codes").select("*").order("created_at",{ascending:false}),
   db.from("offers").select("*").order("created_at",{ascending:false}),
   db.from("banners").select("*").order("sort_order").order("created_at",{ascending:false}),
   db.from("user_profiles").select("id,full_name,created_at").order("created_at",{ascending:false}).limit(200),
   db.from("admin_activity").select("*").order("created_at",{ascending:false}).limit(100),
   db.from("myhd_customer_subscriptions").select("*").order("ends_at",{ascending:true}).limit(1000),
   db.from("myhd_support_requests").select("*").order("created_at",{ascending:false}).limit(500),
   db.from("myhd_content_requests").select("*").order("created_at",{ascending:false}).limit(500),
   db.from("myhd_loyalty_events").select("*").order("created_at",{ascending:false}).limit(1000),
   db.from("myhd_whatsapp_channels").select("*").order("channel_key")
  ]);
  const failed=[p,o,v,s,c,f,b,cs,sr,cr,lo,wa].find(x=>x.error);
  if(failed){showMessage("تعذر تحميل بعض البيانات: "+failed.error.message,true);return;}
  cache={plans:p.data||[],orders:o.data||[],visits:v.data||[],visitors:s.data||[],coupons:c.data||[],offers:f.data||[],ads:b.data||[],customers:u.data||[],activity:a.data||[],customerSubs:cs.data||[],support:sr.data||[],contentRequests:cr.data||[],loyalty:lo.data||[],whatsapp:wa.data||[]};
  setSelectOptions();renderStats();renderAnalytics();renderPlans();renderOrders();renderCustomers();renderCoupons();renderOffers();renderAds();renderVisitors();renderActivity();renderRecentOrders();renderCustomerSubs();renderSupportRequests();renderContentRequests();renderLoyalty();renderWhatsAppChannels();
  showMessage("تم تحديث البيانات بنجاح.");
 }
 function renderAnalytics(){const host=$("analyticsCharts");if(!host)return;const days=[];for(let i=6;i>=0;i--){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-i);const next=new Date(d);next.setDate(next.getDate()+1);const v=cache.visits.filter(x=>{const t=new Date(x.visited_at);return t>=d&&t<next;});const o=cache.orders.filter(x=>{const t=new Date(x.created_at);return t>=d&&t<next;});days.push({label:d.toLocaleDateString("ar",{weekday:"short"}),visits:new Set(v.map(x=>x.visitor_key).filter(Boolean)).size,orders:o.length});}const bars=key=>{const max=Math.max(1,...days.map(x=>x[key]));return days.map(x=>"<div class=mini-chart-col><b>"+x[key]+"</b><span class=mini-chart-bar style=height:"+Math.max(5,Math.round(x[key]/max*100))+"%></span><small>"+x.label+"</small></div>").join("");};host.innerHTML="<div class=panel><div class=panel-head><h2>الزوار خلال آخر 7 أيام</h2><span class=muted>أشخاص مميزون</span></div><div class=mini-chart>"+bars("visits")+"</div></div><div class=panel><div class=panel-head><h2>الطلبات خلال آخر 7 أيام</h2><span class=muted>كل الطلبات</span></div><div class=mini-chart orders-chart>"+bars("orders")+"</div></div>";}
 function renderStats(){
  const now=Date.now(),today=new Date();today.setHours(0,0,0,0);const online=cache.visitors.filter(x=>new Date(x.last_seen).getTime()>now-5*60*1000);
  const todays=cache.visits.filter(x=>new Date(x.visited_at).getTime()>=today.getTime());const todayPeople=new Set(todays.map(x=>x.visitor_key).filter(Boolean)).size;const todayOrders=cache.orders.filter(x=>new Date(x.created_at).getTime()>=today.getTime()).length;
  $("statVisits").textContent=cache.visits.length;$("statToday").textContent=todays.length;$("statPeopleToday").textContent=todayPeople;$("statOrdersToday").textContent=todayOrders;$("statOnline").textContent=online.length;$("statOrders").textContent=cache.orders.length;
  $("statPending").textContent=cache.orders.filter(x=>x.status==="new").length;$("statPlans").textContent=cache.plans.filter(x=>x.is_active).length;
  $("newOrderBadge").textContent=cache.orders.filter(x=>x.status==="new").length;
 }
 function renderPlans(){
  $("adminPlans").innerHTML=cache.plans.length?cache.plans.map(p=>'<article class="admin-item"><div><b>'+esc(p.name)+'</b><small>'+esc(p.category)+' · '+esc(p.price)+' '+esc(p.currency)+' · '+(p.is_active?"نشطة":"متوقفة")+'</small></div><div class="item-actions"><button data-edit-plan="'+p.id+'">تعديل</button><button data-toggle-plan="'+p.id+'" class="danger">'+(p.is_active?"إيقاف":"تفعيل")+'</button><button data-delete-plan="'+p.id+'" class="danger">حذف</button></div></article>').join(""):'<p class="muted">لم تتم إضافة باقات بعد.</p>';
  $("adminPlans").querySelectorAll("[data-edit-plan]").forEach(b=>b.onclick=()=>editPlan(cache.plans.find(p=>p.id===b.dataset.editPlan)));
  $("adminPlans").querySelectorAll("[data-toggle-plan]").forEach(b=>b.onclick=()=>togglePlan(cache.plans.find(p=>p.id===b.dataset.togglePlan)));$("adminPlans").querySelectorAll("[data-delete-plan]").forEach(b=>b.onclick=()=>deletePlan(cache.plans.find(p=>p.id===b.dataset.deletePlan)));
 }
 $("newPlanBtn").onclick=()=>{$("planForm").hidden=false;$("planForm").reset();$("planId").value="";$("planCurrency").value="USD";$("planActive").checked=true;$("planFormTitle").textContent="إضافة باقة جديدة";};
 $("cancelPlan").onclick=()=>$("planForm").hidden=true;
 function editPlan(p){$("planId").value=p.id;$("planName").value=p.name;$("planCategory").value=p.category||"";$("planPrice").value=p.price;$("planCurrency").value=p.currency||"USD";$("planMonths").value=p.duration_months??"";$("planHours").value=p.duration_hours??"";$("planImage").value=p.image_path&&/^https?:\/\//i.test(p.image_path)?p.image_path:"";$("planDescription").value=p.description||"";$("planActive").checked=!!p.is_active;$("planFormTitle").textContent="تعديل الباقة";$("planForm").hidden=false;switchTab("plans");}
 $("planForm").onsubmit=async e=>{e.preventDefault();const id=$("planId").value,payload={name:$("planName").value.trim(),category:$("planCategory").value.trim()||"MY HD",price:Number($("planPrice").value),currency:$("planCurrency").value.trim().toUpperCase(),duration_months:$("planMonths").value?Number($("planMonths").value):null,duration_hours:$("planHours").value?Number($("planHours").value):null,image_path:$("planImage").value.trim()||null,description:$("planDescription").value.trim()||null,is_active:$("planActive").checked};if(!id)payload.code="MYHD-"+Date.now();const r=id?await db.from("subscriptions").update(payload).eq("id",id):await db.from("subscriptions").insert(payload);if(r.error){showMessage(r.error.message,true);return;}await log(id?"تعديل باقة":"إضافة باقة",payload.name);$("planForm").hidden=true;showMessage("تم حفظ الباقة.");await loadDashboard();};
 async function togglePlan(p){const {error}=await db.from("subscriptions").update({is_active:!p.is_active}).eq("id",p.id);if(error){showMessage(error.message,true);return;}await log("تغيير حالة باقة",p.name);await loadDashboard();}
 async function deletePlan(p){if(!p||!confirm("حذف الباقة «"+p.name+"» نهائياً؟"))return;const [orders,coupons,offers]=await Promise.all([db.from("orders").select("id").eq("subscription_id",p.id).limit(1),db.from("coupon_codes").select("id").eq("subscription_id",p.id).limit(1),db.from("offers").select("id").eq("subscription_id",p.id).limit(1)]);if(orders.data?.length||coupons.data?.length||offers.data?.length){showMessage("لا يمكن حذفها لأنها مرتبطة بطلبات أو عروض أو أكواد خصم. أوقفها بدلاً من ذلك للحفاظ على السجلات.",true);return;}const {error}=await db.from("subscriptions").delete().eq("id",p.id);if(error){showMessage("تعذر حذف الباقة: "+error.message,true);return;}await log("حذف باقة",p.name);await loadDashboard();}
 function renderOrders(){
  const q=($("orderSearch").value||"").toLowerCase(),status=$("orderFilter").value,rows=cache.orders.filter(o=>(status==="all"||o.status===status)&&[o.customer_name,o.phone,o.notes].some(x=>String(x||"").toLowerCase().includes(q)));
  $("ordersList").innerHTML=rows.length?rows.map(o=>{const p=cache.plans.find(x=>x.id===o.subscription_id);return '<article class="admin-item order-item"><div class="order-main"><b>'+esc(o.customer_name||"زبون")+' · '+esc(p?.name||"باقة")+'</b><small>'+esc(o.phone||"—")+' · '+fmt(o.created_at)+'</small><small>'+esc(o.notes||"")+'</small></div><div class="order-tools"><select data-order-status="'+o.id+'"><option value="new" '+(o.status==="new"?"selected":"")+'>جديد</option><option value="confirmed" '+(o.status==="confirmed"?"selected":"")+'>تم تأكيد الطلب</option><option value="processing" '+(o.status==="processing"?"selected":"")+'>قيد المعالجة</option><option value="completed" '+(o.status==="completed"?"selected":"")+'>مكتمل</option><option value="cancelled" '+(o.status==="cancelled"?"selected":"")+'>ملغي</option></select>'+(o.status==="confirmed"?'<span class="confirmed-pill">تم التأكيد ✓</span>':(o.status==="new"||o.status==="processing"?'<button class="confirm-order-btn" data-confirm-order="'+o.id+'">✓ تأكيد الطلب</button>':""))+'<button class="mini-danger" data-order-delete="'+o.id+'">حذف</button></div></article>';}).join(""):'<p class="muted">لا توجد طلبات مطابقة.</p>';
  $("ordersList").querySelectorAll("[data-order-status]").forEach(s=>s.onchange=()=>updateOrder(s.dataset.orderStatus,s.value));
  $("ordersList").querySelectorAll("[data-confirm-order]").forEach(b=>b.onclick=()=>confirmOrder(b.dataset.confirmOrder));
  $("ordersList").querySelectorAll("[data-order-delete]").forEach(b=>b.onclick=()=>deleteOrder(b.dataset.orderDelete));
 }
 $("orderSearch").oninput=renderOrders;$("orderFilter").onchange=renderOrders;
 async function confirmOrder(id){if(!confirm("تأكيد هذا الطلب؟"))return;await updateOrder(id,"confirmed");}
 async function updateOrder(id,status){const {error}=await db.from("orders").update({status}).eq("id",id);if(error){showMessage(error.message,true);return;}await log("تحديث حالة طلب",id+" → "+status);await loadDashboard();}
 async function deleteOrder(id){if(!confirm("هل تريد حذف هذا الطلب نهائياً؟"))return;const {error}=await db.from("orders").delete().eq("id",id);if(error){showMessage(error.message,true);return;}await log("حذف طلب",id);await loadDashboard();}
 function renderRecentOrders(){const rows=cache.orders.slice(0,5);$("recentOrders").innerHTML=rows.length?rows.map(o=>'<article class="admin-item"><div><b>'+esc(o.customer_name||"زبون")+'</b><small>'+esc(o.phone||"")+' · '+fmt(o.created_at)+'</small></div><span class="status-pill '+esc(o.status)+'">'+statusName(o.status)+'</span></article>').join(""):'<p class="muted">لا توجد طلبات بعد.</p>';}
 function statusName(s){return ({new:"جديد",confirmed:"تم تأكيد الطلب",processing:"قيد المعالجة",completed:"مكتمل",cancelled:"ملغي"})[s]||s;}
 function renderCustomers(){$("customersList").innerHTML=cache.customers.length?cache.customers.map(c=>'<article class="admin-item"><div><b>'+esc(c.full_name||"زبون")+'</b><small>تاريخ إنشاء الحساب: '+fmt(c.created_at)+'</small></div></article>').join(""):'<p class="muted">لا توجد حسابات زبائن مسجلة بعد. يمكن للزوار التسوق دون حساب.</p>';}
 function renderVisitors(){
  const now=Date.now(),activeRows=cache.visitors.filter(v=>new Date(v.last_seen).getTime()>now-300000),online=[...new Map(activeRows.map(v=>[v.visitor_key||v.session_id,v])).values()],today=new Date();today.setHours(0,0,0,0);const week=Date.now()-7*86400000;
  $("onlineCount").textContent=online.length;const todayRows=cache.visits.filter(v=>new Date(v.visited_at).getTime()>=today.getTime());const weekRows=cache.visits.filter(v=>new Date(v.visited_at).getTime()>=week);$("todayCount").textContent=new Set(todayRows.map(v=>v.visitor_key).filter(Boolean)).size;$("weekCount").textContent=new Set(weekRows.map(v=>v.visitor_key).filter(Boolean)).size;
  $("onlineList").innerHTML=online.length?online.map(v=>'<article class="admin-item"><div><b><span class="live-dot"></span> زائر متصل</b><small>'+esc(v.page_path)+' · آخر نشاط '+fmt(v.last_seen)+'</small></div></article>').join(""):'<p class="muted">لا يوجد زوار نشطون خلال آخر 5 دقائق حالياً.</p>';
  $("visitsList").innerHTML=cache.visits.slice(0,30).map(v=>'<article class="admin-item"><div><b>'+esc(v.page_path||"/")+'</b><small>'+fmt(v.visited_at)+'</small></div></article>').join("")||'<p class="muted">لا توجد زيارات مسجلة بعد.</p>';
 }
 $("refreshVisitors").onclick=loadDashboard;
 $("newCouponBtn").onclick=()=>{$("couponForm").hidden=false;$("couponForm").reset();$("couponActive").checked=true;};
 $("cancelCoupon").onclick=()=>$("couponForm").hidden=true;
 $("couponCode").oninput=()=>{$("couponCode").value=$("couponCode").value.toUpperCase().replace(/[^A-Z0-9_-]/g,"");};
 $("couponForm").onsubmit=async e=>{e.preventDefault();const val=Number($("couponValue").value),type="fixed";if(!Number.isFinite(val)||val<=0){showMessage("أدخل مبلغ خصم صحيح بالدولار.",true);return;}const payload={code:$("couponCode").value.trim().toUpperCase(),discount_type:type,discount_value:val,subscription_id:$("couponPlan").value||null,max_uses:$("couponMax").value?Number($("couponMax").value):null,ends_at:localIso($("couponEnd").value),is_active:$("couponActive").checked};const {error}=await db.from("coupon_codes").insert(payload);if(error){showMessage(error.message,true);return;}await log("إنشاء كود خصم",payload.code);$("couponForm").hidden=true;showMessage("تم إنشاء كود الخصم.");await loadDashboard();};
 function renderCoupons(){$("couponsList").innerHTML=cache.coupons.length?cache.coupons.map(c=>'<article class="admin-item"><div><b class="coupon-code">'+esc(c.code)+'</b><small>'+esc("خصم $"+Number(c.discount_value||0).toFixed(2))+' · الاستخدامات '+esc(c.used_count)+' / '+esc(c.max_uses??"∞")+' · '+(c.is_active?"فعال":"متوقف")+'</small></div><div class="item-actions"><button data-coupon-toggle="'+c.id+'">'+(c.is_active?"إيقاف":"تفعيل")+'</button><button class="danger" data-coupon-delete="'+c.id+'">حذف</button></div></article>').join(""):'<p class="muted">لم تنشئ أكواد خصم بعد.</p>';
  $("couponsList").querySelectorAll("[data-coupon-toggle]").forEach(b=>b.onclick=async()=>{const c=cache.coupons.find(x=>x.id===b.dataset.couponToggle);const {error}=await db.from("coupon_codes").update({is_active:!c.is_active}).eq("id",c.id);if(error){showMessage(error.message,true);return;}await log("تغيير كود خصم",c.code);await loadDashboard();});
  $("couponsList").querySelectorAll("[data-coupon-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("حذف كود الخصم؟"))return;const c=cache.coupons.find(x=>x.id===b.dataset.couponDelete);const {error}=await db.from("coupon_codes").delete().eq("id",c.id);if(error){showMessage(error.message,true);return;}await log("حذف كود خصم",c.code);await loadDashboard();});
 }
 $("newOfferBtn").onclick=()=>{$("offerForm").hidden=false;$("offerForm").reset();$("offerActive").checked=true;};
 $("cancelOffer").onclick=()=>$("offerForm").hidden=true;
 $("offerForm").onsubmit=async e=>{e.preventDefault();const discountValue=Number($("offerValue").value);if(!Number.isFinite(discountValue)||discountValue<=0){showMessage("أدخل مبلغ خصم صحيح بالدولار.",true);return;}const durationValue=Number($("offerDuration").value),durationUnit=$("offerDurationUnit").value,durationMs=durationValue*(durationUnit==="days"?86400000:durationUnit==="hours"?3600000:60000);if(!Number.isFinite(durationValue)||durationValue<=0){showMessage("حدد مدة صحيحة للعرض.",true);return;}const endsAt=new Date(Date.now()+durationMs).toISOString();const payload={title:$("offerTitle").value.trim(),subscription_id:$("offerPlan").value||null,discount_type:"fixed",discount_value:discountValue,ends_at:endsAt,description:$("offerDescription").value.trim()||null,is_active:$("offerActive").checked};if(!payload.subscription_id){showMessage("اختر الباقة التي تريد تطبيق العرض عليها.",true);return;}const {error}=await db.from("offers").insert(payload);if(error){showMessage(error.message,true);return;}await log("إنشاء عرض",payload.title);$("offerForm").hidden=true;showMessage("تم نشر العرض.");await loadDashboard();};
 function renderOffers(){$("offersList").innerHTML=cache.offers.length?cache.offers.map(o=>{const p=cache.plans.find(x=>x.id===o.subscription_id);return '<article class="admin-item"><div><b>'+esc(o.title)+'</b><small>'+esc(p?.name||"كل الباقات")+' · '+"خصم $"+esc(Number(o.discount_value||0).toFixed(2))+' · ينتهي '+fmt(o.ends_at)+' · '+(o.is_active?"منشور":"متوقف")+'</small></div><div class="item-actions"><button data-offer-toggle="'+o.id+'">'+(o.is_active?"إيقاف":"تفعيل")+'</button><button class="danger" data-offer-delete="'+o.id+'">حذف</button></div></article>';}).join(""):'<p class="muted">لا توجد عروض منشورة بعد.</p>';
  $("offersList").querySelectorAll("[data-offer-toggle]").forEach(b=>b.onclick=async()=>{const o=cache.offers.find(x=>x.id===b.dataset.offerToggle);const {error}=await db.from("offers").update({is_active:!o.is_active}).eq("id",o.id);if(error){showMessage(error.message,true);return;}await log("تغيير حالة عرض",o.title);await loadDashboard();});
  $("offersList").querySelectorAll("[data-offer-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("حذف هذا العرض؟"))return;const o=cache.offers.find(x=>x.id===b.dataset.offerDelete);const {error}=await db.from("offers").delete().eq("id",o.id);if(error){showMessage(error.message,true);return;}await log("حذف عرض",o.title);await loadDashboard();});
 }
 function resetAdForm(){$("adForm").reset();$("adId").value="";$("adFormTitle").textContent="إضافة إعلان جديد";$("adActive").checked=true;$("adPreview").textContent="معاينة الصورة ستظهر هنا";$("adPreview").style.backgroundImage="";$("adImage").required=true;}
 $("newAdBtn").onclick=()=>{$("adForm").hidden=false;resetAdForm();};
 $("cancelAd").onclick=()=>$("adForm").hidden=true;
 $("adImage").onchange=()=>{const file=$("adImage").files[0];if(!file)return;if(file.size>5*1024*1024){showMessage("حجم الصورة أكبر من 5 ميغابايت.",true);$("adImage").value="";return;}const url=URL.createObjectURL(file);$("adPreview").style.backgroundImage='url("'+url+'")';$("adPreview").textContent="";};
 $("adForm").onsubmit=async e=>{e.preventDefault();const id=$("adId").value,file=$("adImage").files[0];if(!id&&!file){showMessage("اختر صورة الإعلان أولاً.",true);return;}if(file&&(file.size>5*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type))){showMessage("الصورة يجب أن تكون JPG أو PNG أو WEBP وبحجم لا يتجاوز 5MB.",true);return;}
  let imagePath=null;if(file){showMessage("جارٍ رفع صورة الإعلان...");const path=Date.now()+"-"+Math.random().toString(36).slice(2)+"-"+file.name.replace(/[^a-zA-Z0-9._-]/g,"-");const up=await db.storage.from("myhd-ads").upload(path,file,{contentType:file.type,upsert:false});if(up.error){showMessage("فشل رفع الصورة: "+up.error.message,true);return;}imagePath=db.storage.from("myhd-ads").getPublicUrl(path).data.publicUrl;}
  const payload={title:$("adTitle").value.trim(),placement:$("adPlacement").value,link_url:$("adLink").value.trim()||null,description:$("adDescription").value.trim()||null,ends_at:localIso($("adEnd").value),is_active:$("adActive").checked};if(imagePath)payload.image_path=imagePath;
  const result=id?await db.from("banners").update(payload).eq("id",id):await db.from("banners").insert({...payload,image_path:imagePath});
  if(result.error){showMessage(result.error.message,true);return;}await log(id?"تعديل إعلان":"إضافة إعلان",payload.title);$("adForm").hidden=true;showMessage(id?"تم حفظ تعديلات الإعلان.":"تم رفع الصورة ونشر الإعلان.");await loadDashboard();
 };
 function renderAds(){$("adsList").innerHTML=cache.ads.length?cache.ads.map(a=>'<article class="admin-item ad-item"><img src="'+esc(a.image_path||"")+'" alt=""><div class="ad-copy"><b>'+esc(a.title||"إعلان")+'</b><small>'+esc(a.placement||"home")+' · '+(a.is_active?"نشط":"متوقف")+' · '+(a.ends_at?"ينتهي "+fmt(a.ends_at):"دون تاريخ انتهاء")+'</small></div><div class="item-actions"><button data-ad-edit="'+a.id+'">تعديل</button><button data-ad-toggle="'+a.id+'">'+(a.is_active?"إيقاف":"تفعيل")+'</button><button class="danger" data-ad-delete="'+a.id+'">حذف</button></div></article>').join(""):'<p class="muted">لا توجد إعلانات بعد. أضف إعلانك الأول وارفع صورته.</p>';
  $("adsList").querySelectorAll("[data-ad-edit]").forEach(b=>b.onclick=()=>{const a=cache.ads.find(x=>x.id===b.dataset.adEdit);if(!a)return;resetAdForm();$("adId").value=a.id;$("adFormTitle").textContent="تعديل الإعلان";$("adTitle").value=a.title||"";$("adPlacement").value=a.placement||"home";$("adLink").value=a.link_url||"";$("adDescription").value=a.description||"";$("adEnd").value=a.ends_at?new Date(a.ends_at).toISOString().slice(0,16):"";$("adActive").checked=!!a.is_active;$("adImage").required=false;$("adPreview").textContent="اترك الصورة فارغة للاحتفاظ بالصورة الحالية";$("adPreview").style.backgroundImage=a.image_path?'url("'+a.image_path+'")':"";$("adForm").hidden=false;$("adForm").scrollIntoView({behavior:"smooth",block:"center"});});
  $("adsList").querySelectorAll("[data-ad-toggle]").forEach(b=>b.onclick=async()=>{const a=cache.ads.find(x=>x.id===b.dataset.adToggle);const {error}=await db.from("banners").update({is_active:!a.is_active}).eq("id",a.id);if(error){showMessage(error.message,true);return;}await log("تغيير حالة إعلان",a.title);await loadDashboard();});
  $("adsList").querySelectorAll("[data-ad-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("حذف الإعلان؟"))return;const a=cache.ads.find(x=>x.id===b.dataset.adDelete);const {error}=await db.from("banners").delete().eq("id",a.id);if(error){showMessage(error.message,true);return;}await log("حذف إعلان",a.title);await loadDashboard();});
 }

 function serviceName(v){return v==="VIP"?"MYHD VIP":"MYHD IPTV";}
 function customerSubStatus(v){return ({pending:"بانتظار التفعيل",active:"نشط",expired:"منتهي",cancelled:"ملغي"})[v]||v;}
 function renderCustomerSubs(){
  const host=$("customerSubsList");if(!host)return;
  const rows=cache.customerSubs;
  host.innerHTML=rows.length?rows.map(x=>{const p=cache.plans.find(y=>y.id===x.plan_id);return '<article class="admin-item"><div><b>'+esc(x.customer_name)+' · '+esc(serviceName(x.service_type))+'</b><small>'+esc(x.phone)+' · '+esc(p?.name||"باقة غير محددة")+'</small><small>من '+fmt(x.starts_at)+' إلى '+fmt(x.ends_at)+' · '+customerSubStatus(x.status)+'</small>'+(x.subscription_code?'<small>الكود: '+esc(x.subscription_code)+'</small>':'')+(x.notes?'<small>'+esc(x.notes)+'</small>':'')+'</div><div class="item-actions"><select data-cs-status="'+x.id+'"><option value="pending" '+(x.status==="pending"?"selected":"")+'>بانتظار التفعيل</option><option value="active" '+(x.status==="active"?"selected":"")+'>نشط</option><option value="expired" '+(x.status==="expired"?"selected":"")+'>منتهي</option><option value="cancelled" '+(x.status==="cancelled"?"selected":"")+'>ملغي</option></select><button class="danger" data-cs-delete="'+x.id+'">حذف</button></div></article>';}).join(""):'<p class="muted">لا توجد اشتراكات مسجلة بعد.</p>';
  const plan=$("csPlan");if(plan){const current=plan.value;plan.innerHTML='<option value="">بدون ربط بباقة</option>'+cache.plans.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join("");plan.value=current;}
  host.querySelectorAll("[data-cs-status]").forEach(el=>el.onchange=async()=>{const {error}=await db.from("myhd_customer_subscriptions").update({status:el.value}).eq("id",el.dataset.csStatus);if(error){showMessage(error.message,true);return;}await log("تحديث حالة اشتراك زبون",el.dataset.csStatus);await loadDashboard();});
  host.querySelectorAll("[data-cs-delete]").forEach(el=>el.onclick=async()=>{if(!confirm("حذف سجل الاشتراك؟"))return;const {error}=await db.from("myhd_customer_subscriptions").delete().eq("id",el.dataset.csDelete);if(error){showMessage(error.message,true);return;}await log("حذف سجل اشتراك",el.dataset.csDelete);await loadDashboard();});
 }
 $("customerSubForm").onsubmit=async e=>{
  e.preventDefault();const payload={customer_name:$("csName").value.trim(),phone:$("csPhone").value.trim(),service_type:$("csType").value,plan_id:$("csPlan").value||null,subscription_code:$("csCode").value.trim()||null,starts_at:localIso($("csStart").value),ends_at:localIso($("csEnd").value),status:$("csStatus").value,notes:$("csNotes").value.trim()||null};
  if(!payload.customer_name||!payload.phone){showMessage("أدخل اسم الزبون ورقم واتساب.",true);return;}
  const {error}=await db.from("myhd_customer_subscriptions").insert(payload);if(error){showMessage(error.message,true);return;}
  await log("إضافة اشتراك زبون",payload.customer_name+" · "+payload.phone);e.target.reset();await loadDashboard();
 };
 function renderSupportRequests(){
  const host=$("supportRequestsList");if(!host)return;
  host.innerHTML=cache.support.length?cache.support.map(x=>'<article class="admin-item"><div><b>'+esc(x.subject)+' · '+esc(x.customer_name)+'</b><small>'+esc(x.phone)+' · '+fmt(x.created_at)+'</small><small>'+esc(x.description)+'</small>'+(x.attachment_url?'<small><a href="'+esc(x.attachment_url)+'" target="_blank" rel="noopener">عرض المرفق</a></small>':'')+(x.admin_notes?'<small>ملاحظة الإدارة: '+esc(x.admin_notes)+'</small>':'')+'</div><div class="item-actions"><select data-support-status="'+x.id+'"><option value="new" '+(x.status==="new"?"selected":"")+'>جديد</option><option value="in_progress" '+(x.status==="in_progress"?"selected":"")+'>قيد المعالجة</option><option value="waiting_customer" '+(x.status==="waiting_customer"?"selected":"")+'>بانتظار العميل</option><option value="resolved" '+(x.status==="resolved"?"selected":"")+'>تم الحل</option><option value="closed" '+(x.status==="closed"?"selected":"")+'>مغلق</option></select></div></article>').join(""):'<p class="muted">لا توجد طلبات دعم حالياً.</p>';
  host.querySelectorAll("[data-support-status]").forEach(el=>el.onchange=async()=>{const {error}=await db.from("myhd_support_requests").update({status:el.value}).eq("id",el.dataset.supportStatus);if(error){showMessage(error.message,true);return;}await log("تحديث طلب دعم",el.dataset.supportStatus+" → "+el.value);await loadDashboard();});
 }
 function renderContentRequests(){
  const host=$("contentRequestsList");if(!host)return;
  host.innerHTML=cache.contentRequests.length?cache.contentRequests.map(x=>'<article class="admin-item"><div><b>'+esc(x.content_name)+' · '+esc(x.customer_name)+'</b><small>'+esc(x.phone)+' · '+esc(x.content_type)+' · '+fmt(x.created_at)+'</small><small>'+esc(x.details||"")+'</small>'+(x.admin_notes?'<small>ملاحظة الإدارة: '+esc(x.admin_notes)+'</small>':'')+'</div><div class="item-actions"><select data-content-status="'+x.id+'"><option value="new" '+(x.status==="new"?"selected":"")+'>جديد</option><option value="reviewing" '+(x.status==="reviewing"?"selected":"")+'>قيد المراجعة</option><option value="approved" '+(x.status==="approved"?"selected":"")+'>مقبول</option><option value="rejected" '+(x.status==="rejected"?"selected":"")+'>مرفوض</option><option value="completed" '+(x.status==="completed"?"selected":"")+'>مكتمل</option></select></div></article>').join(""):'<p class="muted">لا توجد طلبات محتوى حالياً.</p>';
  host.querySelectorAll("[data-content-status]").forEach(el=>el.onchange=async()=>{const {error}=await db.from("myhd_content_requests").update({status:el.value}).eq("id",el.dataset.contentStatus);if(error){showMessage(error.message,true);return;}await log("تحديث طلب محتوى",el.dataset.contentStatus+" → "+el.value);await loadDashboard();});
 }
 function renderLoyalty(){
  const host=$("loyaltyList");if(!host)return;const totals={};
  cache.loyalty.forEach(x=>{const key=x.phone||"—";if(!totals[key])totals[key]={name:x.customer_name,points:0,events:0};totals[key].points+=Number(x.points||0);totals[key].events++;});
  const customers=Object.entries(totals).sort((a,b)=>b[1].points-a[1].points);
  host.innerHTML=customers.length?customers.map(([phone,x])=>'<article class="admin-item"><div><b>'+esc(x.name)+' · '+esc(phone)+'</b><small>الرصيد النقطي: '+x.points+' نقطة · '+x.events+' حركة</small></div></article>').join(""):'<p class="muted">لا توجد حركات نقاط مسجلة.</p>';
 }
 $("loyaltyForm").onsubmit=async e=>{
  e.preventDefault();const points=Number($("loyaltyPoints").value),payload={customer_name:$("loyaltyName").value.trim(),phone:$("loyaltyPhone").value.trim(),points,reason:$("loyaltyReason").value.trim()};
  if(!Number.isInteger(points)||points===0){showMessage("أدخل عدداً صحيحاً غير صفري من النقاط.",true);return;}
  const {error}=await db.from("myhd_loyalty_events").insert(payload);if(error){showMessage(error.message,true);return;}await log("تسجيل حركة نقاط",payload.customer_name+" · "+points);e.target.reset();await loadDashboard();
 };
 function renderWhatsAppChannels(){
  const host=$("whatsappChannelsList");if(!host)return;
  host.innerHTML=cache.whatsapp.length?cache.whatsapp.map(x=>'<article class="admin-item"><div><b>'+esc(x.display_name)+'</b><small>حالة الاتصال: '+esc(x.connection_status||"not_connected")+' · '+(x.auto_reply_enabled?"الرد الآلي مفعّل":"الرد الآلي متوقف")+'</small><small>معرّف متجر البوت: '+esc(x.bot_store_id||"لم يُربط بعد")+'</small></div><div class="item-actions"><input aria-label="رقم واتساب" data-wa-phone="'+esc(x.channel_key)+'" value="'+esc(x.phone_number||"")+'" placeholder="+963..." inputmode="tel"><button data-wa-save="'+esc(x.channel_key)+'">حفظ الرقم</button></div></article>').join(""):'<p class="muted">لم تُنشأ قنوات واتساب بعد.</p>';
  host.querySelectorAll("[data-wa-save]").forEach(btn=>btn.onclick=async()=>{const key=btn.dataset.waSave,input=host.querySelector('[data-wa-phone="'+key+'"]'),phone=input.value.trim();const {error}=await db.from("myhd_whatsapp_channels").update({phone_number:phone||null}).eq("channel_key",key);if(error){showMessage(error.message,true);return;}await log("تحديث رقم واتساب",key+" · "+(phone||"فارغ"));await loadDashboard();});
 }

 async function exportBackup(){
  showMessage("جارٍ تجهيز النسخة الاحتياطية...");
  const names=["subscriptions","orders","user_profiles","site_settings","coupon_codes","offers","banners","site_visits","visitor_sessions","admin_activity","myhd_customer_subscriptions","myhd_support_requests","myhd_content_requests","myhd_loyalty_events","myhd_whatsapp_channels"];
  const out=await Promise.all(names.map(async name=>{const rows=[];for(let offset=0;offset<100000;offset+=1000){const {data,error}=await db.from(name).select("*").range(offset,offset+999);if(error)return {error};rows.push(...(data||[]));if(!data||data.length<1000)break;}return {data:rows,error:null};}));
  const failed=out.findIndex(x=>x.error);if(failed>=0){showMessage("تعذر تصدير "+names[failed]+": "+out[failed].error.message,true);return;}
  const data={};names.forEach((name,i)=>data[name]=out[i].data||[]);
  const backup={format:"MYHD_BACKUP_V1",createdAt:new Date().toISOString(),data};
  const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="MYHD-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();URL.revokeObjectURL(url);
  await log("تصدير نسخة احتياطية","MYHD_BACKUP_V1 · "+names.length+" جداول");showMessage("تم تنزيل النسخة الاحتياطية بنجاح.");
 }
 $("exportBackupBtn").onclick=exportBackup;
 $("restoreBackupBtn").onclick=async()=>{
  const file=$("restoreBackupFile").files[0];if(!file){showMessage("اختر ملف النسخة الاحتياطية أولاً.",true);return;}
  if(!confirm("ستتم إضافة أو تحديث السجلات الموجودة في الملف، ولن تُحذف السجلات الحالية. هل تريد المتابعة؟"))return;
  try{
   const raw=await file.text(),backup=JSON.parse(raw);if(backup.format!=="MYHD_BACKUP_V1"||!backup.data||typeof backup.data!=="object")throw new Error("صيغة الملف غير مدعومة.");
   const order=["subscriptions","user_profiles","orders","site_settings","coupon_codes","offers","banners","visitor_sessions","myhd_customer_subscriptions","myhd_support_requests","myhd_content_requests","myhd_loyalty_events","myhd_whatsapp_channels"];
   const conflicts={site_settings:"setting_key",visitor_sessions:"session_id",myhd_whatsapp_channels:"channel_key"};
   let restored=0;
   for(const table of order){const rows=backup.data[table];if(!Array.isArray(rows)||!rows.length)continue;const conflict=conflicts[table]||"id";const {error}=await db.from(table).upsert(rows,{onConflict:conflict});if(error)throw new Error("فشل استعادة "+table+": "+error.message);restored+=rows.length;}
   await log("استعادة نسخة احتياطية","تمت معالجة "+restored+" سجل");showMessage("تمت استعادة "+restored+" سجل. بعض السجلات المرتبطة بحسابات محذوفة قد تحتاج مراجعة.");await loadDashboard();
  }catch(error){showMessage(error.message||"تعذر قراءة النسخة الاحتياطية.",true);}
 };
 function renderActivity(){$("activityList").innerHTML=cache.activity.length?cache.activity.map(x=>'<article class="admin-item"><div><b>'+esc(x.action)+'</b><small>'+esc(x.details||"")+' · '+fmt(x.created_at)+'</small></div></article>').join(""):'<p class="muted">سيظهر هنا سجل التعديلات والإجراءات التي تنفذها الإدارة.</p>';}
 $("exportOrders").onclick=()=>{const rows=[["الاسم","الهاتف","الحالة","التاريخ","ملاحظات"],...cache.orders.map(o=>[o.customer_name,o.phone,statusName(o.status),fmt(o.created_at),o.notes||""])];const csv="\uFEFF"+rows.map(r=>r.map(x=>'"'+String(x??"").replace(/"/g,'""')+'"').join(",")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="myhd-orders.csv";a.click();URL.revokeObjectURL(a.href);};
 verify();
 setInterval(()=>{if(!document.hidden&&!$("dashboard").hidden)loadDashboard();},60000);
})();