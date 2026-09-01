(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const CONFIG = {
    discoveryPolicy: { collectionQualifiedViews: 20 },
    commerce: {
      displayCurrency: "GHS",
      catalogCurrency: "USD",
      chargeCurrency: "USD",
      providerAvailable: true
    },
    affiliate: {
      sellerEcommerceWindowDays: 30,
      publicLinksOpaque: true
    }
  };

  const spaces = {
    personal: {
      id: "personal", name: "Ama's Personal Space", type: "Personal", role: "Owner",
      accent: "#4b275f",
      nav: [
        ["home","⌂","Home"], ["saved","♡","Saved"], ["collections","▦","Collections"],
        ["plans","✓","Plans"], ["discover","⌕","Discover"], ["purchases","◇","Purchases"], ["offline","⇣","Offline"]
      ],
      mobile: [["home","⌂","Home"],["discover","⌕","Discover"],["create","+","Create"],["notifications","◉","Activity"],["you","◎","You"]]
    },
    creator: {
      id: "creator", name: "Ama Creates", type: "Creator", role: "Owner",
      accent: "#a44634",
      nav: [
        ["home","⌂","Home"], ["creator","✦","Public Space"], ["content","▤","Content"], ["collections","▦","Collections"],
        ["audience","◌","Audience"], ["affiliate","↗","Affiliate"], ["promote","◎","Promote"], ["analytics","⌁","Analytics"]
      ],
      mobile: [["home","⌂","Home"],["creator","✦","Space"],["create","+","Create"],["notifications","◉","Activity"],["you","◎","You"]]
    },
    business: {
      id: "business", name: "Acme Studio", type: "Business", role: "Administrator",
      accent: "#245c56",
      nav: [
        ["home","⌂","Overview"], ["catalog","▦","Catalog"], ["orders","◇","Orders"], ["customers","◌","Customers"],
        ["content","▤","Content"], ["promote","◎","Promotions"], ["analytics","⌁","Analytics"], ["integrations","⌘","Integrations"]
      ],
      mobile: [["home","⌂","Overview"],["catalog","▦","Catalog"],["create","+","Create"],["notifications","◉","Activity"],["you","◎","You"]]
    },
    group: {
      id: "group", name: "Friends Trip", type: "Group", role: "Collaborator",
      accent: "#7b5c1a",
      nav: [
        ["home","⌂","Home"], ["plans","✓","Plan"], ["collections","▦","Collections"], ["event","◷","Events"],
        ["activity","◉","Activity"], ["members","◌","People"]
      ],
      mobile: [["home","⌂","Home"],["plans","✓","Plan"],["create","+","Create"],["activity","◉","Activity"],["you","◎","You"]]
    }
  };

  const fixtures = {
    products: [
      { id:"backpack", title:"Everyday Canvas Backpack", seller:"North & Loom", price:68, local:"Approx. GH₵ 735", icon:"🎒", state:"Available", verified:true },
      { id:"laptop-a", title:"14-inch Studio Laptop", seller:"Orbit Systems", price:748, local:"Approx. GH₵ 8,078", icon:"💻", state:"Available", verified:true },
      { id:"headphones", title:"Quiet Studio Headphones", seller:"Sound Form", price:119, local:"Approx. GH₵ 1,285", icon:"🎧", state:"Low stock", verified:true }
    ],
    collection: {
      id:"laptops", title:"Best laptops for university under GH₵10,000",
      note:"A practical shortlist for design, writing and everyday university work.",
      visibility:"Unlisted", qualifiedViews:17,
      items:["laptop-a","headphones"]
    },
    event: { id:"meetup", title:"Accra Creators Meetup", date:"12 Sep · 4:00 PM", location:"Osu, Accra", attendees:74, goal:100 },
    request: { id:"photo", title:"Need a photographer Saturday", budget:"Up to GH₵5,000", place:"Accra", matches:8 },
    campaign: { id:"meetup-promo", title:"Accra Creators Meetup — attendance", status:"Draft", objective:"More attendees", budget:120 },
    order: { id:"ADH-28417", state:"Awaiting delivery confirmation", product:"Everyday Canvas Backpack", amount:"$68.00", code:"482 731", delivered:false, returnState:null }
  };

  const state = {
    route: (location.hash.slice(1) || "home").split("?")[0],
    activeSpace: localStorage.getItem("adohi.space") || "personal",
    theme: localStorage.getItem("adohi.theme") || "light",
    dataSaver: localStorage.getItem("adohi.dataSaver") === "true",
    online: localStorage.getItem("adohi.online") !== "false",
    syncQueue: JSON.parse(localStorage.getItem("adohi.syncQueue") || "[]"),
    saved: JSON.parse(localStorage.getItem("adohi.saved") || '["laptop-a"]'),
    cart: JSON.parse(localStorage.getItem("adohi.cart") || "[]"),
    qualifiedViews: Number(localStorage.getItem("adohi.qualifiedViews") || fixtures.collection.qualifiedViews),
    collectionVisibility: localStorage.getItem("adohi.collectionVisibility") || fixtures.collection.visibility,
    selectedCatalog: new Set(),
    promoteStep: 1,
    promoteDraft: { goal:"More attendees", audience:"Recommended", budget:120, duration:5 },
    account: "Ama Mensah"
  };

  class MockSearchService {
    async search(q) {
      await sleep(180);
      const query = q.toLowerCase();
      const pool = [
        ...fixtures.products.map(p => ({type:"Product", title:p.title, subtitle:p.seller, route:`product/${p.id}`, icon:p.icon})),
        {type:"Collection", title:fixtures.collection.title, subtitle:"Ama Mensah · Unlisted", route:"collection/laptops", icon:"▦"},
        {type:"Event", title:fixtures.event.title, subtitle:`${fixtures.event.date} · ${fixtures.event.location}`, route:"event", icon:"◷"},
        {type:"Request", title:fixtures.request.title, subtitle:`${fixtures.request.budget} · ${fixtures.request.place}`, route:"request", icon:"?"}
      ];
      const actions = [
        {type:"Action", title:"Create event", subtitle:"Create in current Space", action:"create-event", icon:"＋"},
        {type:"Action", title:"Switch to Acme Studio", subtitle:"Business Space", action:"switch-business", icon:"⇄"},
        {type:"Action", title:"Show things waiting to sync", subtitle:`${state.syncQueue.length} pending`, action:"show-offline", icon:"⇣"},
        {type:"Action", title:"Promote this event", subtitle:"Open a simple promotion flow", action:"promote-event", icon:"◎"}
      ];
      return [...pool, ...actions].filter(x => !query || `${x.title} ${x.subtitle} ${x.type}`.toLowerCase().includes(query));
    }
  }

  class MockCommerceService {
    async checkout() {
      if (!state.online) throw new Error("SERVER_CONFIRMATION_REQUIRED");
      await sleep(700);
      return { orderId: fixtures.order.id, simulated: true };
    }
  }

  class MockSyncService {
    enqueue(change) {
      state.syncQueue.push({...change, queuedAt: Date.now()});
      persist();
      updateConnectivity();
    }
    async reconcile() {
      if (!state.online || !state.syncQueue.length) return;
      updateConnectivity("syncing");
      await sleep(900);
      state.syncQueue = [];
      persist();
      updateConnectivity();
      toast("Synced", "Your pending local changes are now reconciled.");
    }
  }

  class MockPromotionService {
    async launch(draft) {
      if (!state.online) throw new Error("SERVER_CONFIRMATION_REQUIRED");
      await sleep(600);
      return { id:"CMP-7312", status:"Pending review", ...draft };
    }
  }

  const services = {
    search: new MockSearchService(),
    commerce: new MockCommerceService(),
    sync: new MockSyncService(),
    promotion: new MockPromotionService()
  };

  const iconMap = { home:"⌂", discover:"⌕", create:"+", notifications:"◉", you:"◎" };

  function sleep(ms){ return new Promise(r => setTimeout(r, ms)); }
  function esc(s=""){ return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m])); }
  function moneyUSD(n){ return new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n); }
  function persist(){
    localStorage.setItem("adohi.space", state.activeSpace);
    localStorage.setItem("adohi.theme", state.theme);
    localStorage.setItem("adohi.dataSaver", state.dataSaver);
    localStorage.setItem("adohi.online", state.online);
    localStorage.setItem("adohi.syncQueue", JSON.stringify(state.syncQueue));
    localStorage.setItem("adohi.saved", JSON.stringify(state.saved));
    localStorage.setItem("adohi.cart", JSON.stringify(state.cart));
    localStorage.setItem("adohi.qualifiedViews", state.qualifiedViews);
    localStorage.setItem("adohi.collectionVisibility", state.collectionVisibility);
  }

  function announce(msg){ $("#srStatus").textContent = msg; }
  function toast(title, detail=""){
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `<strong>${esc(title)}</strong>${detail ? `<small>${esc(detail)}</small>`:""}`;
    $("#toastRegion").appendChild(el);
    setTimeout(() => el.remove(), 3600);
    announce(`${title}. ${detail}`);
  }

  function setRoute(route){
    if (route === "create") return openCreate();
    location.hash = route;
  }

  function currentSpace(){ return spaces[state.activeSpace] || spaces.personal; }

  function applyTheme(){
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.style.setProperty("--space-accent", currentSpace().accent);
  }

  function renderNav(){
    const space = currentSpace();
    $("#spaceButtonLabel").textContent = space.name;
    $("#sidebarNav").innerHTML = space.nav.map(([route, icon, label]) => `
      <button class="nav-button ${isRouteActive(route) ? "active":""}" data-route="${route}">
        <span class="nav-icon" aria-hidden="true">${icon}</span><span class="nav-label">${esc(label)}</span>
      </button>`).join("");
    $("#bottomNav").innerHTML = space.mobile.map(([route, icon, label]) => route === "create"
      ? `<button class="create-mobile" data-action="open-create" aria-label="Create">＋</button>`
      : `<button class="${isRouteActive(route) ? "active":""}" data-route="${route}">
          <span class="nav-icon" aria-hidden="true">${iconMap[route] || icon}</span><span>${esc(label)}</span>
        </button>`).join("");
  }

  function isRouteActive(route){
    const r = state.route.split("/")[0];
    if (route === "home") return r === "home";
    if (route === "saved") return ["saved","collections"].includes(r) && state.activeSpace === "personal";
    return r === route;
  }

  function updateConnectivity(mode){
    const btn = $("#syncButton"), icon = $("#syncIcon"), label = $("#syncLabel");
    btn.classList.remove("is-offline","is-syncing");
    if (mode === "syncing"){
      btn.classList.add("is-syncing"); label.textContent = `Syncing ${state.syncQueue.length}`; icon.textContent = "↻";
    } else if (!state.online){
      btn.classList.add("is-offline"); label.textContent = state.syncQueue.length ? `Offline · ${state.syncQueue.length} waiting` : "Offline"; icon.textContent = "●";
    } else {
      label.textContent = state.syncQueue.length ? `${state.syncQueue.length} waiting` : "Online"; icon.textContent = "●";
    }
  }

  function demoBanner(){
    return `<div class="demo-banner">
      <span><strong>Interactive frontend foundation</strong> · Data and transactions are simulated through replaceable mock adapters.</span>
      <button class="link-button" data-route="welcome">About this demo</button>
    </div>`;
  }

  function pageHeader(kicker, title, subtitle="", actions=""){
    return `<header class="page-header">
      <div><p class="page-kicker">${esc(kicker)}</p><h1 class="page-title">${esc(title)}</h1>${subtitle ? `<p class="page-subtitle">${esc(subtitle)}</p>`:""}</div>
      ${actions ? `<div class="header-actions">${actions}</div>`:""}
    </header>`;
  }

  function actionButton(label, action, cls="button secondary", extra=""){
    return `<button class="${cls}" data-action="${action}" ${extra}>${label}</button>`;
  }

  function render(){
    applyTheme();
    renderNav();
    updateConnectivity();
    const root = $("#main");
    const route = state.route;

    if (route === "welcome") root.innerHTML = viewWelcome();
    else if (route === "home") root.innerHTML = viewHome();
    else if (route === "discover") root.innerHTML = viewDiscover();
    else if (route === "saved") root.innerHTML = viewSaved();
    else if (route === "collections") root.innerHTML = viewCollections();
    else if (route.startsWith("collection/")) root.innerHTML = viewCollection();
    else if (route.startsWith("product/")) root.innerHTML = viewProduct(route.split("/")[1]);
    else if (route === "creator") root.innerHTML = viewCreator();
    else if (route === "event") root.innerHTML = viewEvent();
    else if (route === "request") root.innerHTML = viewRequest();
    else if (route === "catalog") root.innerHTML = viewCatalog();
    else if (route === "orders" || route === "purchases") root.innerHTML = viewOrders();
    else if (route === "cart") root.innerHTML = viewCart();
    else if (route === "checkout") root.innerHTML = viewCheckout();
    else if (route === "order") root.innerHTML = viewOrder();
    else if (route === "promote") root.innerHTML = viewPromote();
    else if (route === "affiliate") root.innerHTML = viewAffiliate();
    else if (route === "notifications") root.innerHTML = viewNotifications();
    else if (route === "activity") root.innerHTML = viewActivity();
    else if (route === "offline") root.innerHTML = viewOffline();
    else if (route === "settings" || route === "you") root.innerHTML = viewSettings();
    else if (route === "integrations") root.innerHTML = viewIntegrations();
    else if (route === "plans") root.innerHTML = viewPlans();
    else if (route === "analytics" || route === "audience" || route === "content" || route === "customers" || route === "members") root.innerHTML = viewGeneric(route);
    else root.innerHTML = viewNotFound();

    renderNav();
    window.scrollTo({top:0, behavior:"instant"});
  }

  function viewWelcome(){
    return `<div class="page">
      ${demoBanner()}
      <section class="hero-band">
        <div>
          <p class="page-kicker" style="color:#ffd8c9">Useful alone. Better together.</p>
          <h1>One place for what you want to save, plan, decide, remember and do.</h1>
          <p>Adohi starts as personal utility. Share when it helps. Grow into communities, commerce, creator work and serious operations only when your context needs them.</p>
          <div class="header-actions">
            <button class="button" data-action="start-demo">Open Ama's Personal Space</button>
            <button class="button ghost" style="color:#fff;border-color:rgba(255,255,255,.4)" data-route="creator">View a public Creator Space</button>
          </div>
        </div>
        <div class="hero-visual" aria-label="Adohi object progression">
          <div class="orbit">
            <div class="orbit-card"><strong>Saved</strong><small>14-inch Studio Laptop</small></div>
            <div class="orbit-card"><strong>Plan</strong><small>Cape Coast Weekend</small></div>
            <div class="orbit-card"><strong>Shared</strong><small>University laptop shortlist</small></div>
            <div class="orbit-center">A</div>
          </div>
        </div>
      </section>
      <section class="section">
        <div class="section-head"><h2>The same Adohi, different context</h2><p>Switch Spaces without rebuilding your work.</p></div>
        <div class="grid cols-4">
          ${Object.values(spaces).map(s => `<article class="card interactive" data-switch-space="${s.id}">
            <span class="chip">${esc(s.type)}</span><h3 style="margin-top:12px">${esc(s.name)}</h3><p>${esc(s.role)}</p>
          </article>`).join("")}
        </div>
      </section>
    </div>`;
  }

  function viewHome(){
    const space = currentSpace();
    if (space.id === "creator") return viewCreatorHome();
    if (space.id === "business") return viewBusinessHome();
    if (space.id === "group") return viewGroupHome();
    return viewPersonalHome();
  }

  function viewPersonalHome(){
    return `<div class="page">
      ${demoBanner()}
      ${pageHeader("Personal", `Good evening, Ama`, "What matters to you right now?", `
        <button class="button secondary" data-action="open-search">⌕ Search</button>
        <button class="button" data-action="open-create">＋ Create</button>`)}
      <section class="grid cols-2">
        <article class="card">
          <div class="section-head"><h2>Today</h2><span class="chip">3 things</span></div>
          <div class="attention-list">
            <div class="attention-item"><span class="attention-icon">◷</span><span class="attention-copy"><strong>${fixtures.event.title}</strong><small>${fixtures.event.date}</small></span><button class="link-button" data-route="event">Open</button></div>
            <div class="attention-item"><span class="attention-icon">↓</span><span class="attention-copy"><strong>Canvas Backpack price changed</strong><small>Saved item · now $68</small></span><button class="link-button" data-route="product/backpack">View</button></div>
            <div class="attention-item"><span class="attention-icon">${state.syncQueue.length ? "↻":"✓"}</span><span class="attention-copy"><strong>${state.syncQueue.length ? `${state.syncQueue.length} change${state.syncQueue.length===1?"":"s"} waiting to sync`:"Everything is synced"}</strong><small>${state.online ? "Your local library is current":"Safe edits remain available offline"}</small></span><button class="link-button" data-route="offline">Details</button></div>
          </div>
        </article>
        <article class="card">
          <div class="section-head"><h2>Continue</h2><span class="chip unlisted">Unlisted</span></div>
          <h3>${fixtures.collection.title}</h3>
          <p>${fixtures.collection.note}</p>
          <div style="margin:18px 0 8px" class="progress"><span style="width:${Math.min(100,state.qualifiedViews/CONFIG.discoveryPolicy.collectionQualifiedViews*100)}%"></span></div>
          <p><strong>${state.qualifiedViews} / ${CONFIG.discoveryPolicy.collectionQualifiedViews}</strong> qualified viewers toward public eligibility.</p>
          <div class="card-actions"><button class="button secondary" data-route="collection/laptops">Open collection</button><button class="button ghost" data-action="share-collection">Share</button></div>
        </article>
      </section>
      <section class="section">
        <div class="section-head"><h2>Saved for later</h2><button class="link-button" data-route="saved">See all</button></div>
        <div class="grid cols-3">${fixtures.products.map(productCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-head"><h2>Your recent spaces</h2><p>One account, separate contexts.</p></div>
        <div class="grid cols-3">
          ${["creator","business","group"].map(id => {
            const s=spaces[id]; return `<article class="card interactive" data-switch-space="${id}">
              <span class="chip">${s.type}</span><h3 style="margin-top:10px">${s.name}</h3><p>${s.role}</p>
            </article>`;
          }).join("")}
        </div>
      </section>
    </div>`;
  }

  function viewCreatorHome(){
    return `<div class="page">
      ${demoBanner()}
      ${pageHeader("Creator · Owner", "Ama Creates", "Create, grow and earn without losing the human side of your Space.", `
        <button class="button secondary" data-route="creator">View public Space</button><button class="button" data-action="open-create">＋ Create</button>`)}
      <div class="metric-strip">
        <div class="metric"><b>18.4k</b><span>Views this month</span></div>
        <div class="metric"><b>2.3k</b><span>Saves</span></div>
        <div class="metric"><b>418</b><span>New followers</span></div>
        <div class="metric"><b>$284</b><span>Available earnings</span></div>
      </div>
      <section class="section grid cols-2">
        <article class="card">
          <div class="section-head"><h2>Needs attention</h2></div>
          <div class="attention-list">
            <div class="attention-item"><span class="attention-icon">↗</span><span class="attention-copy"><strong>9 affiliate conversions pending</strong><small>Awaiting eligibility window</small></span><button class="link-button" data-route="affiliate">Review</button></div>
            <div class="attention-item"><span class="attention-icon">◷</span><span class="attention-copy"><strong>${fixtures.event.title}</strong><small>74 / 100 attendee goal</small></span><button class="link-button" data-route="promote">Promote</button></div>
          </div>
        </article>
        <article class="card">
          <h2 style="margin-top:0">Best next action</h2>
          <p>Your event is getting views but fewer RSVPs than similar public events. A small nearby promotion may help more than increasing posting frequency.</p>
          <div class="card-actions"><button class="button" data-route="promote">Promote event</button><button class="button secondary" data-route="event">View event</button></div>
        </article>
      </section>
    </div>`;
  }

  function viewBusinessHome(){
    return `<div class="page">
      ${demoBanner()}
      ${pageHeader("Business · Administrator", "Acme Studio", "Operational overview focused on what needs attention.", `
        <button class="button secondary" data-action="open-search">⌘ Command</button><button class="button" data-action="open-create">＋ Create</button>`)}
      <div class="metric-strip">
        <div class="metric"><b>14</b><span>Orders today</span></div>
        <div class="metric"><b>3</b><span>Need attention</span></div>
        <div class="metric"><b>$4.8k</b><span>Revenue · 7 days</span></div>
        <div class="metric"><b>2</b><span>Pending approvals</span></div>
      </div>
      <section class="section grid cols-2">
        <article class="card">
          <div class="section-head"><h2>Needs attention</h2><span class="chip">5 items</span></div>
          <div class="attention-list">
            <div class="attention-item"><span class="attention-icon">◇</span><span class="attention-copy"><strong>2 orders awaiting fulfillment</strong><small>Oldest: 2h 18m</small></span><button class="link-button" data-route="orders">Open</button></div>
            <div class="attention-item"><span class="attention-icon">!</span><span class="attention-copy"><strong>Canvas Backpack stock is low</strong><small>6 units remaining</small></span><button class="link-button" data-route="catalog">Review</button></div>
            <div class="attention-item"><span class="attention-icon">⌘</span><span class="attention-copy"><strong>Accounting connection needs attention</strong><small>Last successful sync: yesterday</small></span><button class="link-button" data-route="integrations">Reconnect</button></div>
          </div>
        </article>
        <article class="card">
          <h2 style="margin-top:0">Fulfill today's orders</h2>
          <p><strong>14 total</strong> · 11 on track · 3 need action.</p>
          <div class="progress" style="margin:18px 0 8px"><span style="width:79%"></span></div>
          <p>Recommended next action: resolve the two oldest fulfillment exceptions first.</p>
          <div class="card-actions"><button class="button" data-route="orders">Review orders</button></div>
        </article>
      </section>
    </div>`;
  }

  function viewGroupHome(){
    return `<div class="page">
      ${demoBanner()}
      ${pageHeader("Group · Collaborator", "Cape Coast weekend", "A shared plan that grew naturally from personal lists and notes.", `
        <button class="button secondary" data-route="activity">Activity</button><button class="button" data-action="open-create">＋ Add</button>`)}
      <section class="grid cols-2">
        <article class="card"><h2 style="margin-top:0">Saturday plan</h2>
          <div class="attention-list">
            <div class="attention-item"><span class="attention-icon">✓</span><span class="attention-copy"><strong>Leave Accra</strong><small>7:00 AM · Ama, Kofi, Efua</small></span></div>
            <div class="attention-item"><span class="attention-icon">○</span><span class="attention-copy"><strong>Cape Coast Castle</strong><small>10:30 AM · tickets saved</small></span></div>
            <div class="attention-item"><span class="attention-icon">○</span><span class="attention-copy"><strong>Lunch shortlist</strong><small>3 places · poll open</small></span></div>
          </div>
        </article>
        <article class="card"><h2 style="margin-top:0">Live collaborators</h2><p>Efua is viewing the packing list. Kofi edited transport notes 4 minutes ago.</p><div class="card-actions"><button class="button secondary" data-route="activity">See changes</button></div></article>
      </section>
    </div>`;
  }

  function productCard(p){
    const saved = state.saved.includes(p.id);
    return `<article class="card interactive">
      <div class="object-thumb" style="width:100%;height:150px;font-size:64px;margin-bottom:14px">${p.icon}</div>
      <span class="chip ${p.verified?"verified":""}">${p.verified?"✓ Verified seller":p.state}</span>
      <h3 style="margin-top:10px">${esc(p.title)}</h3>
      <p>${esc(p.seller)}</p>
      <p class="price" style="font-size:21px;margin-top:10px">${moneyUSD(p.price)}<small>${esc(p.local)}</small></p>
      <div class="card-actions"><button class="button secondary small" data-route="product/${p.id}">View</button><button class="button ghost small" data-action="save-product" data-id="${p.id}">${saved?"Saved ✓":"Save"}</button></div>
    </article>`;
  }

  function viewDiscover(){
    return `<div class="page">
      ${pageHeader("Discover", "Find things worth acting on", "Search people, products, events, Spaces, collections and requests—without mixing paid reach into organic trust.")}
      <div class="search-hero"><input id="discoverInput" aria-label="Search Adohi" placeholder="Try “Affordable laptops for design students”" /><button class="button" data-action="discover-search">Search</button></div>
      <div class="tabs" style="margin-top:18px">
        <button class="active">For you</button><button>Nearby</button><button>Products</button><button>Events</button><button>Spaces</button><button>Requests</button>
      </div>
      <section class="section">
        <div class="section-head"><h2>Useful near you</h2><p>Because your locale is set to Accra.</p></div>
        <div class="grid cols-3">
          ${productCard(fixtures.products[0])}
          <article class="card interactive" data-route="event"><span class="chip public">Public event</span><h3 style="margin-top:11px">${fixtures.event.title}</h3><p>${fixtures.event.date} · ${fixtures.event.location}</p><div class="card-actions"><button class="button secondary small" data-route="event">View event</button></div></article>
          <article class="card interactive" data-route="request"><span class="chip">Request</span><h3 style="margin-top:11px">${fixtures.request.title}</h3><p>${fixtures.request.budget} · ${fixtures.request.matches} explainable matches</p><div class="card-actions"><button class="button secondary small" data-route="request">See matches</button></div></article>
        </div>
      </section>
      <section class="section">
        <div class="section-head"><h2>Sponsored</h2><p>Paid placement · separate from organic ranking.</p></div>
        <article class="card"><span class="chip sponsored">Sponsored</span><h3 style="margin-top:11px">Maker Week — Creative Tools Expo</h3><p>Promoted by Maker Week · Accra · Sep 18–20</p></article>
      </section>
    </div>`;
  }

  function viewSaved(){
    const products = fixtures.products.filter(p=>state.saved.includes(p.id));
    return `<div class="page">
      ${pageHeader("Personal", "Saved", "Your private library stays useful even before you follow anyone.", `<button class="button" data-action="open-create">＋ Organize</button>`)}
      ${products.length ? `<div class="grid cols-3">${products.map(productCard).join("")}</div>` : `<div class="empty-state"><div class="emoji">♡</div><h2>Nothing saved yet</h2><p>Save things you want to compare, remember or share.</p><button class="button" data-route="discover">Discover something useful</button></div>`}
    </div>`;
  }

  function viewCollections(){
    return `<div class="page">
      ${pageHeader("Personal", "Collections", "Bring products, places, events, notes and files together around a purpose.", `<button class="button" data-action="new-collection">＋ New collection</button>`)}
      <div class="grid cols-2">
        <article class="collection-cover interactive" style="min-height:280px" data-route="collection/laptops"><span class="chip unlisted" style="align-self:flex-start">Unlisted</span><h1>${fixtures.collection.title}</h1><p>${fixtures.collection.note}</p></article>
        <article class="card"><span class="chip private">Only me</span><h3 style="margin-top:12px">Home office ideas</h3><p>7 saved things · 3 notes</p></article>
      </div>
    </div>`;
  }

  function viewCollection(){
    const threshold = CONFIG.discoveryPolicy.collectionQualifiedViews;
    const unlocked = state.qualifiedViews >= threshold;
    const visibility = state.collectionVisibility;
    return `<div class="page">
      ${pageHeader("Collection", visibility === "Public" ? "Public collection" : "Shared collection", "One object, different states and surfaces.", `
        <span class="chip ${visibility === "Public"?"public":"unlisted"}">${visibility}</span>
        <button class="button secondary" data-action="share-collection">Share</button>`)}
      <div class="collection-hero">
        <article class="collection-cover">
          <span class="chip ${visibility === "Public"?"public":"unlisted"}" style="align-self:flex-start">${visibility === "Public"?"Public · Discoverable":"Anyone with the link"}</span>
          <h1>${fixtures.collection.title}</h1>
          <p>${fixtures.collection.note}</p>
        </article>
        <aside>
          <div class="card">
            <h3>Earned Discovery</h3>
            ${visibility === "Public" ? `<div class="policy-note success"><strong>Published publicly.</strong><br>This collection is now eligible for internal discovery according to policy.</div>` :
              `<p>Qualified engagement can unlock the option to publish. It never publishes automatically.</p>
               <div class="progress" style="margin:16px 0 8px"><span style="width:${Math.min(100,state.qualifiedViews/threshold*100)}%"></span></div>
               <p><strong>${state.qualifiedViews} / ${threshold}</strong> qualified people</p>
               <p>${unlocked ? "Public discovery is available. You decide whether to publish." : `${threshold-state.qualifiedViews} more genuine viewers until public discovery becomes available.`}</p>
               <div class="card-actions">
                 ${unlocked ? `<button class="button" data-action="publish-collection">Publish publicly</button>` : `<button class="button secondary" data-action="simulate-views">Demo: add qualified views</button>`}
                 <button class="button ghost" data-action="keep-unlisted">Keep unlisted</button>
               </div>`}
          </div>
          <div class="policy-note" style="margin-top:14px"><strong>Why this matters</strong><br>Sharing, organic discovery and paid promotion are separate reach systems.</div>
        </aside>
      </div>
      <section class="section">
        <div class="section-head"><h2>Items</h2><button class="link-button" data-action="add-item">Add item</button></div>
        <div class="card">
          ${fixtures.collection.items.map(id => {
            const p=fixtures.products.find(x=>x.id===id);
            return `<div class="object-row"><div class="object-thumb">${p.icon}</div><div class="object-meta"><strong>${p.title}</strong><small>${p.seller} · ${moneyUSD(p.price)}</small></div><div class="object-actions"><button class="button ghost small" data-route="product/${p.id}">Open</button></div></div>`;
          }).join("")}
        </div>
      </section>
    </div>`;
  }

  function viewProduct(id){
    const p = fixtures.products.find(x=>x.id===id) || fixtures.products[0];
    const saved = state.saved.includes(p.id);
    const inCart = state.cart.includes(p.id);
    return `<div class="page">
      ${pageHeader("Product", p.title, `Sold by ${p.seller}`, `<span class="chip verified">✓ Verified seller</span>`)}
      <div class="product-layout">
        <div>
          <div class="product-media" aria-label="${esc(p.title)} visual placeholder">${p.icon}</div>
          <section class="section">
            <h2>Why people save it</h2>
            <p class="page-subtitle">A durable everyday carry with a padded laptop sleeve, simple interior organization and repairable hardware.</p>
          </section>
          <section class="section grid cols-2">
            <article class="card"><h3>Delivery</h3><p>Estimated 1–3 working days in your current region. Final options are confirmed at checkout.</p></article>
            <article class="card"><h3>Returns</h3><p>Eligible items can be requested for return within the purchase-specific policy window. Terms are snapshotted with the order.</p></article>
          </section>
        </div>
        <aside class="product-panel card">
          <span class="chip public">Available</span>
          <h2 style="font-size:28px;margin-bottom:8px">${esc(p.title)}</h2>
          <p>${esc(p.seller)} · <span class="chip verified">Verified</span></p>
          <p class="price">${moneyUSD(p.price)}<small>${esc(p.local)} · display estimate only</small></p>
          <div class="field"><label>Color</label><div class="option-group"><button class="chip">Natural</button><button class="chip">Forest</button><button class="chip">Black</button></div></div>
          <div class="card-actions" style="display:grid">
            <button class="button" data-action="add-cart" data-id="${p.id}">${inCart?"In cart ✓":"Add to cart"}</button>
            <button class="button secondary" data-action="buy-now" data-id="${p.id}">Buy now</button>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <button class="button ghost" data-action="save-product" data-id="${p.id}">${saved?"Saved ✓":"Save"}</button>
              <button class="button ghost" data-action="share-product">Share</button>
            </div>
          </div>
          <div class="policy-note ${state.online?"":"warning"}" style="margin-top:14px">${state.online ? "Checkout requires online confirmation for price, inventory and payment." : "Connect to the internet to confirm this purchase. Saving remains available offline."}</div>
        </aside>
      </div>
    </div>`;
  }

  function viewCreator(){
    return `<div class="page">
      ${pageHeader("Public Creator Space", "Ama Creates", "A public surface with owner controls hidden from visitors.", `
        <button class="button secondary" data-action="follow-creator">Follow</button><button class="button" data-action="message-creator">Message</button>`)}
      <section class="profile-hero">
        <div class="profile-avatar">AM</div>
        <div class="profile-copy"><h1>Ama Mensah <span class="chip verified">✓ Verified</span></h1><p>Design, useful tech and thoughtful everyday systems. I save what I use, explain why, and share the collections that survive real life.</p></div>
        <div class="header-actions"><button class="button" data-action="follow-creator">Follow</button></div>
      </section>
      <div class="tabs"><button class="active">Home</button><button>Collections</button><button>Recommendations</button><button>Events</button><button>Store</button><button>Community</button></div>
      <section class="section">
        <div class="section-head"><h2>Featured collection</h2><span class="chip">Affiliate disclosure</span></div>
        <article class="collection-cover interactive" style="min-height:300px" data-route="collection/laptops"><span class="chip public" style="align-self:flex-start">Public</span><h1>My everyday work setup</h1><p>Tools I actually use, with notes on what I would buy again.</p></article>
      </section>
      <section class="section">
        <div class="section-head"><h2>Recommended products</h2><p>Commercial relationships shown where they affect trust.</p></div>
        <div class="grid cols-3">${fixtures.products.map(productCard).join("")}</div>
      </section>
    </div>`;
  }

  function viewEvent(){
    const e=fixtures.event;
    return `<div class="page">
      ${pageHeader("Public Event", e.title, `${e.date} · ${e.location}`, `
        <button class="button secondary" data-action="save-event">Save</button><button class="button secondary" data-action="share-event">Share</button><button class="button" data-action="rsvp-event">RSVP</button>`)}
      <section class="hero-band" style="min-height:360px">
        <div><span class="chip public">Public · Discoverable</span><h1 style="margin-top:14px">${e.title}</h1><p>A practical evening for creators working across design, media, commerce and community.</p></div>
        <div><div class="card" style="color:var(--text-primary)"><h3>Attendance goal</h3><p><strong>${e.attendees} confirmed</strong> of ${e.goal}</p><div class="progress" style="margin:14px 0"><span style="width:${e.attendees/e.goal*100}%"></span></div><p>23 invitations are waiting for a response.</p>${state.activeSpace==="creator"?`<div class="card-actions"><button class="button" data-route="promote">Promote</button></div>`:""}</div></div>
      </section>
      <section class="section grid cols-3">
        <article class="card"><h3>Venue</h3><p>Osu Creative House<br>Accra, Ghana</p></article>
        <article class="card"><h3>Guests</h3><p>74 confirmed · 23 awaiting response</p></article>
        <article class="card"><h3>Guest-friendly</h3><p>People can understand and RSVP from the shared page before creating an account where policy allows.</p></article>
      </section>
    </div>`;
  }

  function viewRequest(){
    return `<div class="page">
      ${pageHeader("Request", fixtures.request.title, `${fixtures.request.budget} · ${fixtures.request.place}`, `<button class="button secondary" data-action="share-request">Share</button><button class="button" data-action="edit-request">Edit request</button>`)}
      <div class="grid cols-2">
        <section class="card"><h2 style="margin-top:0">What I need</h2><p>Portrait and candid photography for a small Saturday event, 3–4 hours, with light editing and fast delivery of selects.</p><div class="card-actions"><span class="chip">Saturday</span><span class="chip">Accra</span><span class="chip">≤ GH₵5,000</span></div></section>
        <section class="card"><h2 style="margin-top:0">${fixtures.request.matches} matches</h2><p>Matching is based on explicit signals, not opaque personalization.</p></section>
      </div>
      <section class="section">
        <div class="section-head"><h2>Strong matches</h2><p>Why each one matches is visible.</p></div>
        <div class="grid cols-3">
          ${[
            ["Nii Lens Studio","4.9 verified customer history","GH₵4,400","Available Saturday · 6 km away"],
            ["Abena Visuals","4.8 verified customer history","GH₵4,800","Available Saturday · 8 km away"],
            ["Frame & Light","4.7 verified customer history","GH₵3,950","Available Saturday · 11 km away"]
          ].map(x=>`<article class="card"><span class="chip verified">Verified</span><h3 style="margin-top:11px">${x[0]}</h3><p>${x[1]}</p><p style="margin-top:10px"><strong>${x[2]}</strong></p><div class="policy-note success" style="margin-top:13px"><strong>Why this matches</strong><br>${x[3]} · within your budget.</div><div class="card-actions"><button class="button secondary small" data-action="message-provider">Message</button></div></article>`).join("")}
        </div>
      </section>
    </div>`;
  }

  function viewCatalog(){
    const rows = [
      ["backpack","Everyday Canvas Backpack","Physical","$68.00","6","Active"],
      ["laptop-a","14-inch Studio Laptop","Physical","$748.00","18","Active"],
      ["headphones","Quiet Studio Headphones","Physical","$119.00","4","Low stock"],
      ["guide","Workspace Setup Guide","Digital","$12.00","—","Active"]
    ];
    const count=state.selectedCatalog.size;
    return `<div class="page">
      ${pageHeader("Business · Catalog", "Catalog", "Higher-density workspace with reusable bulk-job safeguards.", `<button class="button" data-action="open-create">＋ Add product</button>`)}
      ${count ? `<div class="bulk-bar"><strong>${count} selected</strong><div class="header-actions"><button class="button secondary small" data-action="bulk-preview">Preview bulk action</button><button class="button ghost small" data-action="clear-selection">Clear</button></div></div>`:""}
      <div class="table-wrap">
        <table>
          <thead><tr><th><input type="checkbox" data-action="select-all" ${count===rows.length?"checked":""} aria-label="Select all products"></th><th>Product</th><th>Type</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead>
          <tbody>${rows.map(r=>`<tr>
            <td><input type="checkbox" class="catalog-check" data-id="${r[0]}" ${state.selectedCatalog.has(r[0])?"checked":""} aria-label="Select ${r[1]}"></td>
            <td><strong>${r[1]}</strong><br><small style="color:var(--text-secondary)">Updated today</small></td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td><span class="chip ${r[5]==="Low stock"?"unlisted":"public"}">${r[5]}</span></td><td><button class="link-button" data-route="${r[0]==="backpack"?"product/backpack":"catalog"}">Open</button></td>
          </tr>`).join("")}</tbody>
        </table>
      </div>
      <div class="policy-note" style="margin-top:14px">Destructive or high-impact bulk changes require preview, permission validation and explicit confirmation. Partial failures remain visible instead of being hidden.</div>
    </div>`;
  }

  function viewOrders(){
    return `<div class="page">
      ${pageHeader(state.activeSpace==="business"?"Business":"Personal", state.activeSpace==="business"?"Orders":"Purchases", state.activeSpace==="business"?"Manage fulfillment and exceptions.":"Orders across participating stores appear here.")}
      <div class="card">
        <div class="object-row"><div class="object-thumb">🎒</div><div class="object-meta"><strong>${fixtures.order.product}</strong><small>${fixtures.order.id} · ${fixtures.order.amount} · ${fixtures.order.state}</small></div><div class="object-actions"><button class="button secondary small" data-route="order">Open</button></div></div>
        ${state.activeSpace==="business"?`<div class="object-row"><div class="object-thumb">📦</div><div class="object-meta"><strong>2 orders need fulfillment</strong><small>Oldest exception: 2h 18m</small></div><div class="object-actions"><button class="button secondary small" data-action="resolve-orders">Review</button></div></div>`:""}
      </div>
    </div>`;
  }

  function viewCart(){
    const items = fixtures.products.filter(p=>state.cart.includes(p.id));
    const total = items.reduce((a,b)=>a+b.price,0);
    return `<div class="page">
      ${pageHeader("Commerce", "Cart", "Commerce stays inside the Adohi object/action system.")}
      ${items.length ? `
        <div class="grid cols-2">
          <section class="card">${items.map(p=>`<div class="object-row"><div class="object-thumb">${p.icon}</div><div class="object-meta"><strong>${p.title}</strong><small>${p.seller} · ${moneyUSD(p.price)}</small></div><button class="link-button" data-action="remove-cart" data-id="${p.id}">Remove</button></div>`).join("")}</section>
          <aside class="card"><h2 style="margin-top:0">Summary</h2><div class="setting-row"><span>Items</span><strong>${moneyUSD(total)}</strong></div><div class="setting-row"><span>Delivery</span><span>Confirmed at checkout</span></div><div class="setting-row"><span>Total before delivery/tax</span><strong>${moneyUSD(total)}</strong></div><div class="card-actions"><button class="button" data-route="checkout" ${!state.online?"disabled title='Connect to the internet to confirm checkout'":""}>Continue to checkout</button></div>${!state.online?`<div class="policy-note warning" style="margin-top:12px">Connect to the internet to confirm current price, stock and payment options.</div>`:""}</aside>
        </div>` :
        `<div class="empty-state"><div class="emoji">◇</div><h2>Your cart is empty</h2><p>Saved products stay separate until you decide to buy.</p><button class="button" data-route="discover">Discover</button></div>`}
    </div>`;
  }

  function viewCheckout(){
    const items = fixtures.products.filter(p=>state.cart.includes(p.id));
    if (!items.length) return viewCart();
    const total=items.reduce((a,b)=>a+b.price,0);
    return `<div class="page">
      ${pageHeader("Checkout", "Confirm purchase", "Provider availability is capability-driven; Adohi does not pretend one gateway or country is universal.")}
      <div class="grid cols-2">
        <section>
          <div class="card">
            <h2 style="margin-top:0">Delivery</h2>
            <div class="field"><label for="country">Country / region</label><select id="country"><option>Ghana</option><option>Nigeria</option><option>United Kingdom</option><option>United States</option></select></div>
            <div class="field"><label for="address">Delivery address</label><input id="address" value="Osu, Accra" /></div>
          </div>
          <div class="card" style="margin-top:14px">
            <h2 style="margin-top:0">Payment method</h2>
            <label class="setting-row"><span><strong>Card</strong><br><small style="color:var(--text-secondary)">Available for this checkout configuration</small></span><input type="radio" checked name="payment"></label>
            <label class="setting-row"><span><strong>Mobile money</strong><br><small style="color:var(--text-secondary)">Availability depends on region/provider capability</small></span><input type="radio" name="payment"></label>
          </div>
        </section>
        <aside class="card">
          <h2 style="margin-top:0">Order summary</h2>
          ${items.map(p=>`<div class="object-row"><div class="object-thumb">${p.icon}</div><div class="object-meta"><strong>${p.title}</strong><small>${moneyUSD(p.price)}</small></div></div>`).join("")}
          <div class="setting-row"><span>Charge currency</span><strong>${CONFIG.commerce.chargeCurrency}</strong></div>
          <div class="setting-row"><span>Estimated total</span><strong>${moneyUSD(total)}</strong></div>
          <div class="policy-note"><strong>Return terms are snapshotted with this order.</strong><br>You can review the exact purchase terms later even if the seller changes future policy.</div>
          <div class="card-actions"><button class="button" data-action="place-order" ${!state.online?"disabled":""}>Place simulated order</button></div>
          ${!state.online?`<div class="policy-note warning">Server confirmation required. Adohi will not report an offline purchase as successful.</div>`:""}
        </aside>
      </div>
    </div>`;
  }

  function viewOrder(){
    const o=fixtures.order;
    return `<div class="page">
      ${pageHeader("Order", o.id, `${o.product} · ${o.amount}`, `<span class="chip ${o.delivered?"public":"unlisted"}">${o.delivered?"Delivered":o.state}</span>`)}
      <div class="grid cols-2">
        <section class="card">
          <h2 style="margin-top:0">Delivery progress</h2>
          <div class="timeline">
            <div class="timeline-item done"><strong>Order paid</strong><small>Payment confirmed</small></div>
            <div class="timeline-item done"><strong>Ready</strong><small>Seller prepared the order</small></div>
            <div class="timeline-item done"><strong>Out for delivery</strong><small>Today · 2:10 PM</small></div>
            <div class="timeline-item ${o.delivered?"done":"current"}"><strong>${o.delivered?"Delivered":"Awaiting delivery confirmation"}</strong><small>${o.delivered?"Confirmed by authorized delivery actor":"Receive and inspect the item before sharing your code"}</small></div>
          </div>
        </section>
        <aside class="card">
          ${!o.delivered ? `<h2 style="margin-top:0">Your confirmation code</h2><p style="font-size:36px;letter-spacing:.18em;font-weight:900">${o.code}</p><div class="policy-note warning"><strong>Only give this code after you have actually received and inspected the order.</strong><br>The code is one delivery signal, not the only possible dispute evidence.</div><div class="card-actions"><button class="button secondary" data-action="demo-delivery-confirm">Demo authorized confirmation</button><button class="button ghost" data-action="delivery-problem">I have a delivery problem</button></div>` :
          `<h2 style="margin-top:0">Delivered</h2><div class="policy-note success">Delivery confirmation recorded. Purchase-specific return terms remain available below.</div><div class="card-actions"><button class="button secondary" data-action="return-request">Request return/refund</button></div>`}
          <hr style="border:0;border-top:1px solid var(--border);margin:20px 0">
          <h3>Return / refund</h3>
          <p>${o.returnState ? `<span class="chip unlisted">${o.returnState}</span>` : "Eligible according to the terms captured when you purchased."}</p>
          <button class="link-button" data-action="view-policy">View purchase terms</button>
        </aside>
      </div>
    </div>`;
  }

  function viewPromote(){
    const d=state.promoteDraft, step=state.promoteStep;
    const steps=["Goal","Audience","Budget","Preview"];
    return `<div class="page">
      ${pageHeader("Promote", "Reach more people", "A simple promotion flow for ordinary users; professional campaign controls remain available in higher-density contexts.")}
      <div class="card" style="max-width:760px;margin:0 auto">
        <div class="stepper">${steps.map((_,i)=>`<span class="${i+1<step?"done":i+1===step?"current":""}"></span>`).join("")}</div>
        ${step===1 ? `<h2>What do you want to achieve?</h2><div class="grid cols-2">${["More views","More followers","More attendees","More sales"].map(x=>`<button class="card interactive" data-action="select-goal" data-value="${x}" style="text-align:left;${d.goal===x?"border-color:var(--space-accent)":""}"><strong>${x}</strong><p>${x==="More attendees"?"Help relevant people discover and RSVP to your event.":"Choose this as the campaign outcome."}</p></button>`).join("")}</div>`:""}
        ${step===2 ? `<h2>Who should see it?</h2><div class="grid cols-2">${["Recommended","Nearby","My country","Custom"].map(x=>`<button class="card interactive" data-action="select-audience" data-value="${x}" style="text-align:left;${d.audience===x?"border-color:var(--space-accent)":""}"><strong>${x}</strong><p>${x==="Recommended"?"Use the event and public context to find relevant people.":"Audience option"}</p></button>`).join("")}</div>`:""}
        ${step===3 ? `<h2>Budget and duration</h2><div class="field"><label for="promoBudget">Budget</label><input id="promoBudget" type="number" min="10" value="${d.budget}"><small>Example amount shown in your current display currency. No result is guaranteed.</small></div><div class="field"><label for="promoDays">Duration</label><select id="promoDays"><option value="3">3 days</option><option value="5" selected>5 days</option><option value="7">7 days</option></select></div>`:""}
        ${step===4 ? `<h2>Review promotion</h2><div class="setting-row"><span>Object</span><strong>${fixtures.event.title}</strong></div><div class="setting-row"><span>Goal</span><strong>${d.goal}</strong></div><div class="setting-row"><span>Audience</span><strong>${d.audience}</strong></div><div class="setting-row"><span>Budget</span><strong>GH₵${d.budget}</strong></div><div class="setting-row"><span>Duration</span><strong>${d.duration} days</strong></div><div class="policy-note">Sponsored placement remains clearly labelled and does not increase organic trust or bypass privacy/publication rules.</div>`:""}
        <div class="card-actions" style="justify-content:space-between;margin-top:22px">
          <button class="button secondary" data-action="promo-back" ${step===1?"disabled":""}>Back</button>
          <button class="button" data-action="${step===4?"promo-launch":"promo-next"}">${step===4?"Launch simulated promotion":"Continue"}</button>
        </div>
      </div>
    </div>`;
  }

  function viewAffiliate(){
    return `<div class="page">
      ${pageHeader("Creator · Earnings", "Affiliate", "Opaque public links, private source labels and transparent earning states.", `<button class="button" data-action="new-affiliate-link">＋ Create link</button>`)}
      <div class="metric-strip">
        <div class="metric"><b>1,842</b><span>Clicks</span></div>
        <div class="metric"><b>64</b><span>Conversions</span></div>
        <div class="metric"><b>$126</b><span>Pending</span></div>
        <div class="metric"><b>$284</b><span>Available</span></div>
      </div>
      <section class="section">
        <div class="section-head"><h2>Your links</h2><p>Labels are private; public URLs stay opaque.</p></div>
        <div class="table-wrap"><table><thead><tr><th>Private label</th><th>Destination</th><th>Public link</th><th>Clicks</th><th>Conversions</th><th></th></tr></thead><tbody>
          ${[
            ["WhatsApp","Everyday Canvas Backpack","go.adohi.com/K7mQ4x","784","31"],
            ["Instagram","My everyday work setup","go.adohi.com/M2aP8v","692","24"],
            ["Newsletter","14-inch Studio Laptop","go.adohi.com/Q9fL3n","366","9"]
          ].map(r=>`<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td><code>${r[2]}</code></td><td>${r[3]}</td><td>${r[4]}</td><td><button class="link-button" data-action="copy-link" data-link="${r[2]}">Copy</button></td></tr>`).join("")}
        </tbody></table></div>
      </section>
      <div class="policy-note" style="margin-top:14px">Attribution windows and commission rules are policy-driven. This frontend does not expose affiliate identifiers in editable URLs.</div>
    </div>`;
  }

  function viewNotifications(){
    return `<div class="page">
      ${pageHeader("Attention", "Notifications", "What needs your attention is distinct from general activity and authoritative audit history.")}
      <div class="tabs"><button class="active">All</button><button>Orders</button><button>Collaboration</button><button>Promotion</button><button>Security</button></div>
      <div class="card" style="margin-top:16px">
        <div class="object-row"><div class="object-thumb">↗</div><div class="object-meta"><strong>Your collection is close to public eligibility</strong><small>${state.qualifiedViews} / ${CONFIG.discoveryPolicy.collectionQualifiedViews} qualified viewers</small></div><button class="link-button" data-route="collection/laptops">Open</button></div>
        <div class="object-row"><div class="object-thumb">📦</div><div class="object-meta"><strong>Your order is awaiting delivery confirmation</strong><small>Only share the code after you receive and inspect the item.</small></div><button class="link-button" data-route="order">Review</button></div>
        <div class="object-row"><div class="object-thumb">◎</div><div class="object-meta"><strong>Promotion draft is ready</strong><small>${fixtures.event.title}</small></div><button class="link-button" data-route="promote">Continue</button></div>
      </div>
    </div>`;
  }

  function viewActivity(){
    return `<div class="page">
      ${pageHeader("Context", "Activity", "What happened around objects and relationships.")}
      <div class="card">
        <div class="object-row"><div class="object-thumb">AM</div><div class="object-meta"><strong>Ama added 3 items</strong><small>Cape Coast Weekend Plan · 18 minutes ago</small></div></div>
        <div class="object-row"><div class="object-thumb">EK</div><div class="object-meta"><strong>Efua voted on lunch options</strong><small>Cape Coast Weekend Plan · 41 minutes ago</small></div></div>
        <div class="object-row"><div class="object-thumb">↗</div><div class="object-meta"><strong>Collection gained 2 qualified viewers</strong><small>Best laptops for university · Today</small></div></div>
      </div>
    </div>`;
  }

  function viewOffline(){
    return `<div class="page">
      ${pageHeader("Resilience", "Offline & sync", "Offline is a product state, not an error page.", `<button class="button ${state.online?"secondary":""}" data-action="toggle-network">${state.online?"Go offline (demo)":"Reconnect (demo)"}</button>`)}
      <div class="grid cols-2">
        <section class="card">
          <h2 style="margin-top:0">${state.online?"Online":"Offline"}</h2>
          <p>${state.online?"New server-authoritative actions can be confirmed.":"Safe local edits still work. Payments and other authoritative actions wait for a connection."}</p>
          <div class="card-actions"><span class="chip ${state.online?"public":"offline"}">${state.online?"Online":"Offline"}</span>${state.syncQueue.length?`<span class="chip syncing">${state.syncQueue.length} waiting</span>`:""}</div>
        </section>
        <section class="card">
          <h2 style="margin-top:0">Data Saver</h2><p>${state.dataSaver?"On — smaller media, reduced prefetching and lighter background behavior.":"Off — standard media and background behavior."}</p>
          <div class="card-actions"><button class="button secondary" data-action="toggle-data-saver">${state.dataSaver?"Turn off":"Turn on"}</button></div>
        </section>
      </div>
      <section class="section">
        <div class="section-head"><h2>Changes waiting</h2><p>Local changes reconcile when connection returns.</p></div>
        ${state.syncQueue.length ? `<div class="card">${state.syncQueue.map(x=>`<div class="object-row"><div class="object-thumb">↻</div><div class="object-meta"><strong>${esc(x.label)}</strong><small>Saved on this device · will sync when online</small></div><span class="chip syncing">Waiting</span></div>`).join("")}</div>` :
          `<div class="empty-state"><div class="emoji">✓</div><h2>Everything is synced</h2><p>Your locally safe changes are reconciled.</p></div>`}
      </section>
    </div>`;
  }

  function viewSettings(){
    return `<div class="page">
      ${pageHeader("Settings", "Your settings", "Scope stays explicit: account preferences are separate from Space configuration.")}
      <div class="settings-layout">
        <nav class="settings-nav"><button class="active">Account</button><button>Preferences</button><button>Privacy</button><button>Notifications</button><button>Space settings</button></nav>
        <section>
          <div class="card">
            <h2 style="margin-top:0">Appearance & data</h2>
            <div class="setting-row"><div><strong>Dark mode</strong><p>Use a darker interface on this device.</p></div><button class="switch ${state.theme==="dark"?"on":""}" data-action="toggle-theme" aria-label="Toggle dark mode"></button></div>
            <div class="setting-row"><div><strong>Data Saver</strong><p>Prefer smaller media, less prefetching and lighter background updates.</p></div><button class="switch ${state.dataSaver?"on":""}" data-action="toggle-data-saver" aria-label="Toggle Data Saver"></button></div>
            <div class="setting-row"><div><strong>Display currency</strong><p>Local estimates help you compare. Transaction currency is confirmed at checkout.</p></div><strong>GHS</strong></div>
            <div class="setting-row"><div><strong>External ads</strong><p>Preference may be available by plan/policy. Adohi-native Sponsored objects remain separately labelled.</p></div><button class="switch on" aria-label="External ads enabled"></button></div>
          </div>
          <div class="card" style="margin-top:14px">
            <h2 style="margin-top:0">Current scope</h2>
            <div class="setting-row"><span>Account</span><strong>${state.account}</strong></div>
            <div class="setting-row"><span>Space</span><strong>${currentSpace().name}</strong></div>
            <div class="setting-row"><span>Role</span><strong>${currentSpace().role}</strong></div>
          </div>
        </section>
      </div>
    </div>`;
  }

  function viewIntegrations(){
    return `<div class="page">
      ${pageHeader("Business · Settings", "Integrations", "A consistent connection lifecycle; provider details appear only because this is an administrator context.", `<button class="button">＋ Connect</button>`)}
      <div class="grid cols-2">
        <article class="card"><span class="chip public">Healthy</span><h3 style="margin-top:11px">Calendar</h3><p>Reads event availability · writes scheduled sessions.</p><div class="setting-row"><span>Last successful sync</span><strong>8 min ago</strong></div><div class="card-actions"><button class="button secondary small">Manage</button></div></article>
        <article class="card"><span class="chip unlisted">Needs attention</span><h3 style="margin-top:11px">Accounting</h3><p>Reads orders and refunds · writes summarized transactions.</p><div class="setting-row"><span>Last successful sync</span><strong>Yesterday</strong></div><div class="card-actions"><button class="button small" data-action="reconnect-integration">Reconnect</button></div></article>
      </div>
    </div>`;
  }

  function viewPlans(){
    return `<div class="page">
      ${pageHeader(currentSpace().type, currentSpace().id==="group"?"Cape Coast Weekend Plan":"Plans", currentSpace().id==="group"?"Dates, people, products, places, files and budget can belong to the same plan.":"Personal planning stays lightweight and connected to saved objects.")}
      <div class="grid cols-2">
        <article class="card"><span class="chip private">Only me</span><h3 style="margin-top:10px">Laptop purchase plan</h3><p>Compare 3 options · Budget GH₵10,000 · Reminder Sep 3</p><div class="card-actions"><button class="button secondary small" data-route="collection/laptops">Open comparison</button></div></article>
        <article class="card"><span class="chip unlisted">Shared</span><h3 style="margin-top:10px">Cape Coast Weekend Plan</h3><p>5 people · 8 tasks · 3 places · 2 files</p></article>
      </div>
    </div>`;
  }

  function viewGeneric(route){
    const names={analytics:"Analytics",audience:"Audience",content:"Content",customers:"Customers",members:"People"};
    return `<div class="page">${pageHeader(currentSpace().type, names[route] || "Workspace", "This surface reuses the same Adohi shell and semantic states.")}
      <div class="empty-state"><div class="emoji">✦</div><h2>${names[route] || "Workspace"} foundation</h2><p>This vertical is intentionally represented as a reusable surface rather than a disconnected mini-app.</p><button class="button" data-route="home">Back to ${state.activeSpace==="business"?"Overview":"Home"}</button></div></div>`;
  }

  function viewNotFound(){
    return `<div class="page"><div class="empty-state"><div class="emoji">⌕</div><h2>That surface isn't in this prototype</h2><p>The frontend foundation focuses on representative high-value vertical slices rather than hundreds of shallow screens.</p><button class="button" data-route="home">Go home</button></div></div>`;
  }

  function modalTemplate(title, body){
    return `<div class="modal-head"><div><h2>${title}</h2></div><button class="modal-close" data-action="close-modal" aria-label="Close">×</button></div><div class="modal-body">${body}</div>`;
  }

  function openModal(title, body){
    const dialog=$("#modal");
    $("#modalContent").innerHTML = modalTemplate(title, body);
    dialog.showModal();
  }
  function closeModal(){ if ($("#modal").open) $("#modal").close(); }

  function openSpaces(){
    openModal("Switch Space", `
      <p style="color:var(--text-secondary);margin-top:0">Space changes operating context. It does not sign you into a different human account.</p>
      <div class="modal-list">
        ${Object.values(spaces).map(s=>`<button data-switch-space="${s.id}"><span class="glyph">${s.id===state.activeSpace?"✓":"◌"}</span><span><strong>${s.name}</strong><small>${s.type} · ${s.role}</small></span><span>›</span></button>`).join("")}
      </div>
      <p class="modal-section-title">Space actions</p>
      <div class="modal-list"><button data-action="create-space"><span class="glyph">＋</span><span><strong>Create a Space</strong><small>Start with understandable intent</small></span><span>›</span></button></div>`);
  }

  function openAccount(){
    openModal("Accounts", `
      <p style="color:var(--text-secondary);margin-top:0">Account switching and Space switching are intentionally separate.</p>
      <div class="modal-list">
        <button><span class="glyph">AM</span><span><strong>Ama Mensah</strong><small>Active account · 4 Spaces</small></span><span>✓</span></button>
        <button data-action="demo-account-switch"><span class="glyph">AK</span><span><strong>Ama K.</strong><small>Demo second account</small></span><span>›</span></button>
      </div>
      <p class="modal-section-title">Account</p>
      <div class="modal-list">
        <button data-route="settings"><span class="glyph">⚙</span><span><strong>Account settings</strong><small>Privacy, security, appearance and data</small></span><span>›</span></button>
        <button data-route="welcome"><span class="glyph">i</span><span><strong>About this prototype</strong><small>Frontend foundation and simulated adapters</small></span><span>›</span></button>
      </div>`);
  }

  function openCreate(){
    const choices = {
      personal:[["▦","Collection","Save things around a purpose"],["≡","List","Simple or collaborative list"],["✎","Note","Capture an idea"],["✓","Plan","Dates, tasks, people and files"],["◷","Event","Private or shareable event"],["⇄","Comparison","Compare saved options"],["?","Request","Ask for something you need"]],
      creator:[["✦","Post","Publish an update"],["▦","Collection","Recommendations or resources"],["↗","Recommendation","Connect content to an object"],["◷","Event","Host something"],["◇","Product","Sell where enabled"],["◎","Campaign","Promote a public object"]],
      business:[["◇","Product","Add to catalog"],["▤","Content","Publish useful content"],["%","Offer","Create an offer"],["◷","Event","Create an event"],["?","Request","Post a business need"],["◎","Campaign","Promote an eligible object"],["◌","Team invitation","Invite a teammate"]],
      group:[["✓","Plan","Shared plan"],["≡","List","Collaborative list"],["◷","Event","Group event"],["▦","Collection","Shared collection"],["?","Poll","Make a decision together"]]
    }[state.activeSpace];
    openModal(`Create in ${currentSpace().name}`, `
      <p style="color:var(--text-secondary);margin-top:0">Only likely actions for this context are shown.</p>
      <div class="modal-list">${choices.map(c=>`<button data-action="create-choice" data-kind="${c[1]}"><span class="glyph">${c[0]}</span><span><strong>${c[1]}</strong><small>${c[2]}</small></span><span>›</span></button>`).join("")}</div>`);
  }

  async function openSearch(){
    openModal("Search Adohi or run an action", `
      <div class="search-hero"><input id="commandInput" autofocus placeholder="Search objects or actions…" aria-label="Search objects or actions"><button class="button" data-action="run-command-search">Search</button></div>
      <div id="commandResults" style="margin-top:14px"><p style="color:var(--text-secondary)">Try “laptop”, “create event”, “Acme”, or “sync”.</p></div>`);
    setTimeout(()=>$("#commandInput")?.focus(),20);
    renderCommandResults("");
  }

  async function renderCommandResults(q){
    const target=$("#commandResults"); if(!target)return;
    target.innerHTML=`<div class="card"><p>Searching…</p></div>`;
    const results=await services.search.search(q);
    target.innerHTML=`<div class="modal-list">${results.slice(0,10).map(r=>`<button ${r.route?`data-route="${r.route}"`:`data-command-action="${r.action}"`}><span class="glyph">${r.icon}</span><span><strong>${esc(r.title)}</strong><small>${esc(r.type)} · ${esc(r.subtitle)}</small></span><span>›</span></button>`).join("")}</div>`;
  }

  function openShareCollection(){
    const threshold=CONFIG.discoveryPolicy.collectionQualifiedViews;
    openModal("Share collection", `
      <p>Anyone with this secure link can view this collection. It is not listed in public discovery while unlisted.</p>
      <div class="field"><label for="shareLink">Opaque share link</label><input id="shareLink" value="go.adohi.com/u/7Yp4mQ9xK2" readonly></div>
      <div class="card-actions"><button class="button" data-action="copy-share-link">Copy link</button><button class="button secondary" data-action="invite-people">Invite people</button><button class="button ghost" data-action="qr-demo">QR</button></div>
      <hr style="border:0;border-top:1px solid var(--border);margin:20px 0">
      <h3>Earned Discovery</h3>
      <div class="progress"><span style="width:${Math.min(100,state.qualifiedViews/threshold*100)}%"></span></div>
      <p><strong>${state.qualifiedViews} / ${threshold}</strong> qualified viewers. ${state.qualifiedViews>=threshold?"Publishing is now available, but remains your choice.":`${threshold-state.qualifiedViews} more genuine viewers until public discovery becomes available.`}</p>
      <div class="policy-note">Paid promotion cannot bypass privacy or public-eligibility policy.</div>
      <p class="modal-section-title">Link settings</p>
      <div class="modal-list"><button data-action="pause-link"><span class="glyph">Ⅱ</span><span><strong>Pause link</strong><small>Temporarily stop new access</small></span><span>›</span></button><button data-action="revoke-link"><span class="glyph">×</span><span><strong>Revoke link</strong><small>Create a new link later if needed</small></span><span>›</span></button></div>`);
  }

  function switchSpace(id){
    if(!spaces[id])return;
    state.activeSpace=id;
    state.route="home";
    persist(); applyTheme(); closeModal();
    if(location.hash.slice(1)!=="home") location.hash="home"; else render();
    toast("Space switched", spaces[id].name);
  }

  async function placeOrder(){
    try{
      const result=await services.commerce.checkout();
      fixtures.order.state="Awaiting delivery confirmation";
      state.cart=[];
      persist();
      toast("Simulated order created", `${result.orderId} · server-confirmation pattern demonstrated.`);
      setRoute("order");
    }catch(e){
      toast("Connect to the internet", "This purchase requires server confirmation.");
    }
  }

  function openReturn(){
    openModal("Request return or refund", `
      <div class="policy-note"><strong>Eligible according to your purchase-specific terms.</strong><br>The seller's future policy changes do not alter this order's captured terms.</div>
      <div class="field"><label for="returnReason">What happened?</label><select id="returnReason"><option>Item not as described</option><option>Damaged item</option><option>Wrong item</option><option>Changed my mind</option></select></div>
      <div class="field"><label for="returnDetail">Details</label><textarea id="returnDetail" placeholder="Add useful details…"></textarea></div>
      <div class="field"><label>Evidence</label><button class="button secondary" data-action="mock-evidence">＋ Add photo or file</button><small>This prototype does not upload real files.</small></div>
      <div class="card-actions"><button class="button" data-action="submit-return">Submit request</button><button class="button secondary" data-action="close-modal">Cancel</button></div>`);
  }

  function openBulkPreview(){
    const count=state.selectedCatalog.size;
    if(!count){ toast("Select products first"); return; }
    openModal("Preview bulk action", `
      <p><strong>${count} products</strong> selected.</p>
      <div class="field"><label for="bulkOperation">Action</label><select id="bulkOperation"><option>Archive selected</option><option>Add category</option><option>Update metadata</option></select></div>
      <div class="policy-note warning"><strong>Preview only.</strong><br>Permissions will be validated again before the job runs. This demo intentionally returns one partial failure.</div>
      <div class="card-actions"><button class="button" data-action="run-bulk">Confirm and run simulated job</button><button class="button secondary" data-action="close-modal">Cancel</button></div>`);
  }

  async function runBulk(){
    const count=state.selectedCatalog.size;
    $("#modalContent").innerHTML=modalTemplate("Bulk job running", `<p>Processing ${count} selected products…</p><div class="progress"><span id="bulkProgress" style="width:15%"></span></div><p id="bulkProgressText">Permission checks complete.</p>`);
    await sleep(500); $("#bulkProgress").style.width="55%"; $("#bulkProgressText").textContent="Applying changes…";
    await sleep(700); $("#bulkProgress").style.width="100%"; $("#bulkProgressText").textContent="Finished with a partial failure.";
    await sleep(300);
    $("#modalContent").innerHTML=modalTemplate("Bulk job complete", `<div class="metric-strip"><div class="metric"><b>${Math.max(0,count-1)}</b><span>Success</span></div><div class="metric"><b>${count?1:0}</b><span>Failed</span></div><div class="metric"><b>0</b><span>Skipped</span></div><div class="metric"><b>${count}</b><span>Total</span></div></div><div class="policy-note warning" style="margin-top:16px">One item failed because its state changed while the job was running. You can retry only the failed item.</div><div class="card-actions"><button class="button" data-action="retry-failed">Retry failed</button><button class="button secondary" data-action="close-modal">Done</button></div>`);
  }

  async function launchPromotion(){
    try{
      const result=await services.promotion.launch(state.promoteDraft);
      state.promoteStep=1;
      toast("Promotion submitted", `${result.status} · no results are guaranteed.`);
      setRoute("home");
    }catch(e){ toast("Connect to the internet", "Promotion launch requires server confirmation."); }
  }

  document.addEventListener("click", async (e)=>{
    const routeEl=e.target.closest("[data-route]");
    if(routeEl){
      e.preventDefault();
      closeModal();
      setRoute(routeEl.dataset.route);
      return;
    }
    const spaceEl=e.target.closest("[data-switch-space]");
    if(spaceEl){ switchSpace(spaceEl.dataset.switchSpace); return; }

    const el=e.target.closest("[data-action]");
    if(!el)return;
    const action=el.dataset.action;

    if(action==="open-spaces") openSpaces();
    else if(action==="open-account") openAccount();
    else if(action==="open-create") openCreate();
    else if(action==="open-search") openSearch();
    else if(action==="close-modal") closeModal();
    else if(action==="start-demo"){ state.activeSpace="personal"; state.route="home"; persist(); setRoute("home"); }
    else if(action==="toggle-theme"){ state.theme=state.theme==="dark"?"light":"dark"; persist(); applyTheme(); render(); }
    else if(action==="toggle-data-saver"){ state.dataSaver=!state.dataSaver; persist(); render(); toast(`Data Saver ${state.dataSaver?"on":"off"}`, state.dataSaver?"Media and background behavior are now lighter.":"Standard media behavior restored."); }
    else if(action==="toggle-network"){
      state.online=!state.online; persist(); render();
      toast(state.online?"Back online":"Offline mode", state.online?"Reconciling safe local changes…":"Safe local edits remain available.");
      if(state.online) services.sync.reconcile();
    }
    else if(action==="save-product"){
      const id=el.dataset.id;
      const idx=state.saved.indexOf(id);
      if(idx>=0){ state.saved.splice(idx,1); toast("Removed from Saved"); }
      else { state.saved.push(id); toast("Saved", state.online?"Added to your personal library.":"Saved on this device · will sync when online."); if(!state.online) services.sync.enqueue({type:"save",id,label:`Saved ${fixtures.products.find(p=>p.id===id)?.title || "item"}`}); }
      persist(); render();
    }
    else if(action==="add-cart"){ if(!state.cart.includes(el.dataset.id))state.cart.push(el.dataset.id); persist(); render(); toast("Added to cart"); }
    else if(action==="remove-cart"){ state.cart=state.cart.filter(x=>x!==el.dataset.id); persist(); render(); }
    else if(action==="buy-now"){ if(!state.cart.includes(el.dataset.id))state.cart.push(el.dataset.id); persist(); setRoute("checkout"); }
    else if(action==="place-order") await placeOrder();
    else if(action==="share-collection") openShareCollection();
    else if(action==="copy-share-link" || action==="copy-link"){ const t=el.dataset.link || "go.adohi.com/u/7Yp4mQ9xK2"; navigator.clipboard?.writeText(t); toast("Link copied", "The public link is opaque; attribution and access rules stay server-side."); }
    else if(action==="simulate-views"){ state.qualifiedViews=CONFIG.discoveryPolicy.collectionQualifiedViews; persist(); render(); toast("Public discovery unlocked", "Publishing is available, but nothing was published automatically."); }
    else if(action==="publish-collection"){ state.collectionVisibility="Public"; persist(); render(); toast("Published publicly", "This collection can now participate in discovery according to policy."); }
    else if(action==="keep-unlisted"){ toast("Kept unlisted", "Public eligibility does not force publication."); }
    else if(action==="demo-delivery-confirm"){ fixtures.order.delivered=true; fixtures.order.state="Delivered"; render(); toast("Delivery confirmed", "Simulated authorized actor confirmation recorded."); }
    else if(action==="delivery-problem"){ openModal("Delivery problem", `<div class="policy-note warning">Do not share the confirmation code if you have not received and inspected the order.</div><div class="field"><label>What happened?</label><textarea placeholder="Describe the delivery issue…"></textarea></div><div class="card-actions"><button class="button" data-action="submit-dispute">Open simulated dispute</button></div>`); }
    else if(action==="return-request") openReturn();
    else if(action==="submit-return"){ fixtures.order.returnState="Request submitted"; closeModal(); render(); toast("Return request submitted", "The request now has its own visible progress state."); }
    else if(action==="view-policy"){ openModal("Purchase-specific return terms", `<p>Eligible return requests may be submitted within the period captured on this order. The exact terms shown here are a snapshot for this purchase.</p><div class="policy-note">Platform safeguards and applicable legal requirements remain higher-level constraints.</div>`); }
    else if(action==="bulk-preview") openBulkPreview();
    else if(action==="run-bulk") await runBulk();
    else if(action==="clear-selection"){ state.selectedCatalog.clear(); render(); }
    else if(action==="select-all"){
      state.selectedCatalog.clear();
      if(el.checked) ["backpack","laptop-a","headphones","guide"].forEach(id=>state.selectedCatalog.add(id));
      render();
    }
    else if(action==="retry-failed"){ closeModal(); toast("Retry queued", "Only the failed item would be retried in a real bulk-job adapter."); state.selectedCatalog.clear(); render(); }
    else if(action==="select-goal"){ state.promoteDraft.goal=el.dataset.value; render(); }
    else if(action==="select-audience"){ state.promoteDraft.audience=el.dataset.value; render(); }
    else if(action==="promo-next"){
      if(state.promoteStep===3){
        const b=$("#promoBudget"), d=$("#promoDays");
        if(b) state.promoteDraft.budget=Number(b.value||120);
        if(d) state.promoteDraft.duration=Number(d.value||5);
      }
      state.promoteStep=Math.min(4,state.promoteStep+1); render();
    }
    else if(action==="promo-back"){ state.promoteStep=Math.max(1,state.promoteStep-1); render(); }
    else if(action==="promo-launch") await launchPromotion();
    else if(action==="run-command-search"){ renderCommandResults($("#commandInput")?.value || ""); }
    else if(action==="discover-search"){ const q=$("#discoverInput")?.value || ""; openSearch(); setTimeout(()=>{ if($("#commandInput")){$("#commandInput").value=q;renderCommandResults(q);}},50); }
    else if(action==="create-choice"){ const kind=el.dataset.kind; closeModal(); toast(`${kind} draft created`, state.online?"Draft lives in the current Space.":"Saved on this device · will sync when online."); if(!state.online) services.sync.enqueue({type:"draft",label:`${kind} draft`}); }
    else if(action==="create-space"){ closeModal(); openModal("What are you creating?", `<div class="modal-list">${["Something for me","Family / group","Creator presence","Community","Church / ministry","Business","Store","Organization","Developer project"].map(x=>`<button data-action="space-intent" data-value="${x}"><span class="glyph">＋</span><span><strong>${x}</strong><small>Start with a sensible capability set</small></span><span>›</span></button>`).join("")}</div>`); }
    else if(action==="space-intent"){ closeModal(); toast("Space draft started", `${el.dataset.value} · advanced modules are not forced during creation.`); }
    else if(action==="new-affiliate-link"){ openModal("Create affiliate link", `<div class="field"><label>Destination</label><select><option>Everyday Canvas Backpack</option><option>My everyday work setup</option></select></div><div class="field"><label>Private source label</label><input value="WhatsApp status"></div><div class="policy-note">The public URL will be opaque. Affiliate identity and campaign metadata stay behind the resolver.</div><div class="card-actions"><button class="button" data-action="create-affiliate-link">Create opaque link</button></div>`); }
    else if(action==="create-affiliate-link"){ closeModal(); toast("Opaque link created","go.adohi.com/R4nX8q"); }
    else if(action==="reconnect-integration"){ toast("Reconnected", "A real adapter would reauthenticate and rerun health checks."); }
    else if(["follow-creator","message-creator","rsvp-event","save-event","share-event","share-product","share-request","edit-request","message-provider","resolve-orders","invite-people","qr-demo","pause-link","revoke-link","add-item","new-collection","mock-evidence","submit-dispute","demo-account-switch","follow-creator"].includes(action)){
      toast("Demo interaction", "This action uses the shared Adohi action grammar and would call a replaceable domain adapter.");
      if(action==="submit-dispute") closeModal();
    }
  });

  document.addEventListener("change", (e)=>{
    if(e.target.matches(".catalog-check")){
      if(e.target.checked) state.selectedCatalog.add(e.target.dataset.id);
      else state.selectedCatalog.delete(e.target.dataset.id);
      render();
    }
  });

  document.addEventListener("keydown",(e)=>{
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){ e.preventDefault(); openSearch(); }
    if(e.key==="Escape") closeModal();
    if(e.key==="Enter" && e.target?.id==="commandInput"){ renderCommandResults(e.target.value); }
  });

  document.addEventListener("click",(e)=>{
    const cmd=e.target.closest("[data-command-action]");
    if(!cmd)return;
    const a=cmd.dataset.commandAction; closeModal();
    if(a==="switch-business") switchSpace("business");
    else if(a==="show-offline") setRoute("offline");
    else if(a==="promote-event") setRoute("promote");
    else if(a==="create-event"){ openCreate(); }
  });

  window.addEventListener("hashchange",()=>{ state.route=(location.hash.slice(1)||"home").split("?")[0]; render(); });

  if("serviceWorker" in navigator){
    window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
  }

  applyTheme();
  render();
})();