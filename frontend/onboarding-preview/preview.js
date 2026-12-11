(() => {
  const STORAGE_KEY = "gm-manual-onboarding-preview-v1";
  const $ = (id) => document.getElementById(id);
  let companyTemplate={entityType:"Company",version:1,coreFields:[{key:"commercialName",draftKey:"companyName"},{key:"description",draftKey:"description"},{key:"companyType",draftKey:"companyType"},{key:"primaryCustomer",draftKey:"customer"}]};
  fetch("/templates/bibles/company/profile.json", { credentials: "omit" }).then(r=>r.ok?r.json():null).then(profile=>{if(profile?.entityType==="Company"&&profile.version===1&&Array.isArray(profile.coreFields))companyTemplate=profile;}).catch(()=>{});
  const translations = {
    en: {
      steps:["Company","Brand Identity","Products & Services","Locations","Review"], step:n=>`STEP ${n} OF 5`, continue:"Continue", back:"Back", review:"Review", reviewTitle:"Review your Bible drafts", edit:"Edit", returnReview:"Return to Review", save:"Save draft", saved:"Saved in this browser", savedCompany:"Company draft saved in this browser", failed:"This browser could not save the preview draft.",
      companyName:"Business name", description:"Business description", offerType:"What do you offer?", product:"Products", service:"Services", both:"Both", industry:"Industry (optional)", industryPlaceholder:"Choose an industry", industryOther:"Describe your industry", moreCompany:"More company details", yearEstablished:"Year established", founders:"Founder(s)", employeeCount:"Number of employees", website:"Website", brandName:"Brand name", differentName:"Use a different name", brandNameHint:"By default, your brand name follows your business name.",
      connect:"Connect", disconnect:"Disconnect", disconnected:"Disconnected", sourceUrlError:"Enter a website URL starting with https:// or http://.", sourceFacebook:"Facebook Page", sourceInstagram:"Instagram professional account",
      logo:"Logo (optional)", logoHelp:"The image is analyzed on this device and is not saved or uploaded.", colors:"Colors", suggestions:"Suggested colors — choose any to add them", addColor:"Add a color", pickColor:"Choose a color", removeColor:"Remove", tone:"How do you sound?", unanswered:"Unanswered", casual:"Casual", mostlyCasual:"Mostly casual", balanced:"Balanced", mostlyFormal:"Mostly formal", formal:"Formal", clear:"Clear answer", brandDetails:"Add brand details", visualStyle:"Visual style", pricePosition:"Price position", approach:"Approach", minimal:"Minimal", mostlyMinimal:"Mostly minimal", lowCost:"Budget friendly", midRange:"Mid range", premium:"Premium", mostlyExpressive:"Mostly expressive", expressive:"Expressive", affordable:"Affordable", luxury:"Luxury", traditional:"Traditional", mostlyTraditional:"Mostly traditional", mostlyInnovative:"Mostly innovative", innovative:"Innovative",
      audienceType:"Who are your customers?", individuals:"Individuals", businesses:"Businesses", audienceBoth:"Both", other:"Other", beSpecific:"Be more specific (optional)", whichCustomers:"Which customers?", current:"Current", wantReach:"Want to reach", bothCustomers:"Both", whatWant:"What do they want?", saveTime:"Save time", saveMoney:"Save money", reliableResults:"Get reliable results", reduceRisk:"Reduce risk", otherOutcome:"Other", outcomePlaceholder:"Describe the outcome", matters:"What matters when they buy?", price:"Price", reliability:"Reliability", speed:"Speed", unknown:"Unknown", slightly:"Slightly important", important:"Important", decisive:"Decisive", based:"What are these answers based on?", estimate:"My estimate", conversations:"Customer conversations", sales:"Sales records", survey:"Survey", mixed:"Mixed or unsure", sourceUnspecified:"Source unspecified", profile:"Audience profile", editAudience:"Edit audience",
      offerings:"Products and services", offeringHint:"Add products or services if useful. You can leave this blank.", addProduct:"Add product", addService:"Add service", productName:"Product name", serviceName:"Service name", difference:"What makes it different?", differenceHint:"A short factual detail for your draft.", remove:"Remove", addAnother:"Add another offering", chooseType:"Choose a type",
      delivery:"How do you deliver?", online:"Online", inPerson:"In person", deliveryBoth:"Both", reach:"Where can you serve customers?", local:"Local", regional:"Regional", nationwide:"Nationwide", international:"International", areas:"Named service areas", areaPlaceholder:"City, state, or country", addArea:"Add area", address:"Street address", representative:"Main representative", languages:"Languages you serve customers in", english:"English", spanish:"Spanish", languageOther:"Other", languageName:"Language name", addLanguage:"Add language", goal:"Main marketing goal", timeframe:"When would you like to work toward it?", nextMonth:"Next month", nextQuarter:"Next quarter", noDate:"No fixed date",
      empty:"Not provided", optionalGaps:"Optional details you could still add", skipped:"Add this optional detail", coreStatus:"Company confirmation", awaiting:"Not confirmed", confirmedAt:"Confirmed in local preview", confirm:"Confirm Company answers", reconfirm:"Confirm revised Company answers", confirmedButton:"Company answers confirmed", needsConfirmation:"Review all four Company answers and confirm them explicitly.", confirmed:"Company answers confirmed in this local preview.", coreNeeds:"Needed to confirm", legal:"A legal name is not collected or inferred.", localNote:"This preview saves draft answers only in this browser. AI is disabled.", clearDraft:"Clear preview draft", clearConfirm:"Clear this browser's preview draft?", cleared:"Preview draft cleared.", nameRequired:"Enter a business name to save the Company draft.",
      bCompany:"Company Bible", bBrand:"Brand Bible", bAudience:"Audience Bible", bProducts:"Products and services Bible", bBusiness:"Business context Bible", bMarketing:"Marketing Bible", businessFacts:"Draft facts", approvedClaim:"Owner-supplied detail; not an approved marketing claim.",
      industries:["Agriculture","Arts and entertainment","Automotive","Construction","Education","Financial services","Food and beverage","Healthcare","Hospitality and tourism","Manufacturing","Professional services","Real estate","Retail","Technology","Transportation and logistics","Other"],
      sourceEstimate:"You estimate", sourceConversations:"As you report it, customer conversations suggest", sourceSales:"Your sales records suggest", sourceSurvey:"Your survey suggests", sourceMixed:"You describe the source as mixed or unsure", currentText:"are current customers", wantText:"are customers you want to reach", bothText:"include current customers and people you want to reach", desire:"want to", reliabilityPhrase:"reliability is decisive", legacyNote:"A previous voice answer is preserved. Choose a wording above to update it.", legacyToneLabel:"Previous tone choices",
      decisive:"Decisive", scales:{price:["Unknown","Slightly important","Important","Decisive"],reliability:["Unknown","Slightly important","Important","Decisive"],speed:["Unknown","Slightly important","Important","Decisive"]}
    },
    es: {
      steps:["Empresa","Identidad de marca","Productos y servicios","Ubicaciones","Revisión"], step:n=>`PASO ${n} DE 5`, continue:"Continuar", back:"Atrás", review:"Revisar", reviewTitle:"Revisa tus borradores de Biblia", edit:"Editar", returnReview:"Volver a Revisión", save:"Guardar borrador", saved:"Guardado en este navegador", savedCompany:"Borrador de empresa guardado en este navegador", failed:"Este navegador no pudo guardar el borrador.",
      companyName:"Nombre del negocio", description:"Descripción del negocio", offerType:"¿Qué ofreces?", product:"Productos", service:"Servicios", both:"Ambos", industry:"Sector (opcional)", industryPlaceholder:"Elige un sector", industryOther:"Describe tu sector", moreCompany:"Más detalles de la empresa", yearEstablished:"Año de fundación", founders:"Fundador(es)", employeeCount:"Número de empleados", website:"Sitio web", brandName:"Nombre de marca", differentName:"Usar otro nombre", brandNameHint:"Por defecto, el nombre de marca sigue al nombre del negocio.",
      connect:"Conectar", disconnect:"Desconectar", disconnected:"Desconectado", sourceUrlError:"Ingresa una URL que comience con https:// o http://.", sourceFacebook:"Página de Facebook", sourceInstagram:"Cuenta profesional de Instagram",
      logo:"Logotipo (opcional)", logoHelp:"La imagen se analiza en este dispositivo y no se guarda ni se carga.", colors:"Colores", suggestions:"Colores sugeridos: elige cuáles agregar", addColor:"Agregar color", pickColor:"Elegir un color", removeColor:"Quitar", tone:"¿Cómo se expresa tu marca?", unanswered:"Sin respuesta", casual:"Informal", mostlyCasual:"Mayormente informal", balanced:"Equilibrada", mostlyFormal:"Mayormente formal", formal:"Formal", clear:"Borrar respuesta", brandDetails:"Agregar detalles de marca", visualStyle:"Estilo visual", pricePosition:"Posición de precio", approach:"Enfoque", minimal:"Minimalista", mostlyMinimal:"Mayormente minimalista", lowCost:"Económico", midRange:"Precio medio", premium:"Premium", mostlyExpressive:"Mayormente expresivo", expressive:"Expresivo", affordable:"Accesible", luxury:"De lujo", traditional:"Tradicional", mostlyTraditional:"Mayormente tradicional", mostlyInnovative:"Mayormente innovador", innovative:"Innovador",
      audienceType:"¿Quiénes son tus clientes?", individuals:"Personas", businesses:"Empresas", audienceBoth:"Ambos", other:"Otro", beSpecific:"Especifica un poco más (opcional)", whichCustomers:"¿Qué clientes?", current:"Actuales", wantReach:"A quienes quieres alcanzar", bothCustomers:"Ambos", whatWant:"¿Qué buscan?", saveTime:"Ahorrar tiempo", saveMoney:"Ahorrar dinero", reliableResults:"Obtener resultados confiables", reduceRisk:"Reducir riesgos", otherOutcome:"Otro", outcomePlaceholder:"Describe el resultado", matters:"¿Qué valoran al comprar?", price:"Precio", reliability:"Confiabilidad", speed:"Rapidez", unknown:"No se sabe", slightly:"Algo importante", important:"Importante", decisive:"Decisivo", based:"¿En qué se basan estas respuestas?", estimate:"Mi estimación", conversations:"Conversaciones con clientes", sales:"Registros de ventas", survey:"Encuesta", mixed:"Mixto o incierto", sourceUnspecified:"Fuente sin especificar", profile:"Perfil de audiencia", editAudience:"Editar audiencia",
      offerings:"Productos y servicios", offeringHint:"Agrega productos o servicios si te sirve. Puedes dejarlo vacío.", addProduct:"Agregar producto", addService:"Agregar servicio", productName:"Nombre del producto", serviceName:"Nombre del servicio", difference:"¿Qué lo hace diferente?", differenceHint:"Un dato breve y factual para tu borrador.", remove:"Quitar", addAnother:"Agregar otra oferta", chooseType:"Elige un tipo",
      delivery:"¿Cómo entregas?", online:"En línea", inPerson:"En persona", deliveryBoth:"Ambos", reach:"¿Dónde puedes atender?", local:"Local", regional:"Regional", nationwide:"Nacional", international:"Internacional", areas:"Zonas de servicio", areaPlaceholder:"Ciudad, estado o país", addArea:"Agregar zona", address:"Dirección", representative:"Representante principal", languages:"Idiomas en los que atiendes a tus clientes", english:"Inglés", spanish:"Español", languageOther:"Otro", languageName:"Nombre del idioma", addLanguage:"Agregar idioma", goal:"Objetivo principal de marketing", timeframe:"¿Cuándo quieres trabajar para lograrlo?", nextMonth:"Próximo mes", nextQuarter:"Próximo trimestre", noDate:"Sin fecha fija",
      empty:"Sin respuesta", optionalGaps:"Datos opcionales que aún puedes agregar", skipped:"Agregar este dato opcional", coreStatus:"Confirmación de empresa", awaiting:"Sin confirmar", confirmedAt:"Confirmado en la vista previa local", confirm:"Confirmar respuestas de empresa", reconfirm:"Confirmar respuestas actualizadas", confirmedButton:"Respuestas confirmadas", needsConfirmation:"Revisa y confirma explícitamente las cuatro respuestas de empresa.", confirmed:"Respuestas de empresa confirmadas en esta vista previa local.", coreNeeds:"Falta para confirmar", legal:"No se recopila ni se deduce un nombre legal.", localNote:"Esta vista previa guarda respuestas solo en este navegador. La IA está desactivada.", clearDraft:"Borrar borrador", clearConfirm:"¿Borrar el borrador de vista previa de este navegador?", cleared:"Borrador borrado.", nameRequired:"Escribe el nombre del negocio para guardar el borrador de empresa.",
      bCompany:"Biblia de empresa", bBrand:"Biblia de marca", bAudience:"Biblia de audiencia", bProducts:"Biblia de productos y servicios", bBusiness:"Biblia del contexto del negocio", bMarketing:"Biblia de marketing", businessFacts:"Datos del borrador", approvedClaim:"Dato aportado por el propietario; no es una afirmación aprobada para marketing.",
      industries:["Agricultura","Arte y entretenimiento","Automotriz","Construcción","Educación","Servicios financieros","Alimentos y bebidas","Salud","Turismo y hospitalidad","Manufactura","Servicios profesionales","Bienes raíces","Comercio minorista","Tecnología","Transporte y logística","Otro"],
      sourceEstimate:"Estimas", sourceConversations:"Según comentas, las conversaciones con clientes sugieren", sourceSales:"Tus registros de ventas sugieren", sourceSurvey:"Tu encuesta sugiere", sourceMixed:"Describes la fuente como mixta o incierta", sourceUnspecified:"Fuente sin especificar", currentText:"son clientes actuales", wantText:"son clientes que quieres alcanzar", bothText:"incluyen clientes actuales y personas que quieres alcanzar", desire:"buscan", reliabilityPhrase:"la confiabilidad es decisiva", decisive:"Decisivo", legacyNote:"Se conserva una respuesta de voz anterior. Elige una opción para actualizarla.", legacyToneLabel:"Tonos anteriores", clear:"Borrar respuesta",
      scales:{price:["No se sabe","Algo importante","Importante","Decisivo"],reliability:["No se sabe","Algo importante","Importante","Decisivo"],speed:["No se sabe","Algo importante","Importante","Decisivo"]}
    }
  };
  const lang=()=>document.documentElement.lang==="es"?"es":"en", c=()=>translations[lang()];
  const id=()=>globalThis.crypto?.randomUUID?.()||`company-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const clean=()=>({setupVersion:2,step:0,wizardStarted:false,entryStage:null,accountType:"",billing:"monthly",sourceWebsite:"",sampleConnections:{facebook:true,instagram:true},companyName:"",description:"",companyType:"",industry:"",industryOther:"",yearEstablished:"",founders:"",employeeCount:"",website:"",brandName:"",sameName:true,tones:[],tone:"",formality:null,legacyFormality:null,palette:[],audienceType:"",audienceSpecific:"",customer:"",audienceScope:"",desiredOutcome:"",outcomeOther:"",priceImportance:"",reliabilityImportance:"",speedImportance:"",audienceSource:"",offerings:[],delivery:"",location:"",representative:"",reachLevels:[],serviceAreas:[],languages:[],goal:"",goalTimeframe:"",returnToReview:false,companyBible:{id:id(),entityType:"Company",version:1,status:"Draft",lastUpdated:new Date().toISOString(),confirmations:[]}});
  let draft=clean(), suggestedPalette=[];
  try {
    const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null");
    if(saved?.version===1&&saved.draft&&typeof saved.draft==="object"){
      const old=saved.draft;draft={...clean(),...old,companyBible:{...clean().companyBible,...old.companyBible},offerings:Array.isArray(old.offerings)?old.offerings:[]};
      draft.sampleConnections={facebook:old.sampleConnections?.facebook!==false,instagram:old.sampleConnections?.instagram!==false};
      if(old.setupVersion!==2){draft.step=([0,1,0,2,3,4][Math.max(0,Math.min(5,Number(old.step)||0))]);draft.returnToReview=Boolean(old.returnToReview);draft.setupVersion=2;}
      // Before plan selection existed, every saved draft came from the wizard.
      if (!Object.hasOwn(old, "accountType") || old.step > 0) draft.wizardStarted = true;
      draft.tones=Array.isArray(old.tones)?old.tones:(old.tone?[old.tone]:[]); draft.palette=Array.isArray(old.palette)?old.palette:[]; draft.reachLevels=Array.isArray(old.reachLevels)?old.reachLevels:[]; draft.serviceAreas=Array.isArray(old.serviceAreas)?old.serviceAreas:[]; draft.languages=Array.isArray(old.languages)?old.languages:[];
      // Only old endpoint values have an unambiguous wording. Preserve other legacy values without calling them Balanced.
      if(typeof old.formality==="string"&&["casual","mostlyCasual","balanced","mostlyFormal","formal"].includes(old.formality))draft.formality=old.formality;else if(old.formality===0)draft.formality="casual";else if(old.formality===4)draft.formality="formal";else if(old.formality!==null&&old.formality!==undefined){draft.formality=null;draft.legacyFormality=old.formality;}else draft.formality=null;
      if(!draft.audienceType&&old.customer)draft.audienceSpecific=old.customer;
      if(old.desiredOutcome&&!["saveTime","saveMoney","reliableResults","reduceRisk","other"].includes(old.desiredOutcome)){draft.desiredOutcome="other";draft.outcomeOther=String(old.desiredOutcome);}
      draft.languages=[...new Set(draft.languages.map(v=>String(v).trim()).filter(Boolean))];
    }
  } catch { /* Browser storage is optional. */ }
  const audienceText=()=>{const type={individuals:c().individuals,businesses:c().businesses,both:c().audienceBoth,other:c().other}[draft.audienceType]||"";return [type,draft.audienceSpecific||(!draft.audienceType?draft.customer:"")].filter(Boolean).join(" · ");};
  const coreValues=()=>Object.fromEntries(companyTemplate.coreFields.map(({key,draftKey})=>[key,draftKey==="companyName"?String(draft.companyName||"").trim():draftKey==="customer"?audienceText():draft[draftKey]]));
  const coreComplete=()=>Object.values(coreValues()).every(Boolean), confirmation=()=>draft.companyBible.confirmations.at(-1)||null;
  const isConfirmed=()=>{const rec=confirmation();return Boolean(rec&&rec.revision===draft.companyBible.version&&JSON.stringify(rec.values)===JSON.stringify(coreValues()));};
  const persist=(core=false)=>{draft.companyBible.lastUpdated=new Date().toISOString();if(core)draft.companyBible.version+=1;try{localStorage.setItem(STORAGE_KEY,JSON.stringify({version:1,draft}));const s=$("saved-status");if(s)s.textContent=c().saved;}catch{const s=$("saved-status");if(s)s.textContent=c().failed;}};
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const label=(title,node,cls="field")=>{const wrap=el("label",cls),span=el("span","",title);wrap.append(span,node);return wrap;};
  const btn=(text,fn,cls="secondary-link")=>{const b=el("button",cls,text);b.type="button";b.addEventListener("click",fn);return b;};
  const input=(key,title,{area=false,placeholder="",core=false,id:fieldId="",type="text",min=""}={})=>{const n=document.createElement(area?"textarea":"input");if(!area)n.type=type;n.value=draft[key]||"";if(placeholder)n.placeholder=placeholder;if(min!="")n.min=String(min);if(fieldId)n.id=fieldId;n.addEventListener("input",()=>{const changed=core&&draft[key]!==n.value;draft[key]=n.value;if(key==="companyName"&&draft.sameName)draft.brandName=n.value;persist(changed);if(key==="companyName")updateSave();if(key==="goal")updateTimeframe();if(key==="audienceSpecific")draft.customer=n.value;if(["audienceSpecific","outcomeOther"].includes(key))refreshAudienceProfile();});return label(title,n);};
  const choiceGroup=(title,key,items,{multi=false,optional=false,onchange=null}={})=>{const fs=el("fieldset","choice-group"),legend=el("legend","",title),row=el("div","choice-row");fs.append(legend,row);items.forEach(([value,caption])=>{const lab=el("label","choice"),control=document.createElement("input");control.type=multi?"checkbox":"radio";control.name=key;control.value=value;control.checked=multi?draft[key].includes(value):draft[key]===value;lab.append(control,el("span","",caption));control.addEventListener("change",()=>{if(multi)draft[key]=control.checked?[...draft[key],value]:draft[key].filter(x=>x!==value);else draft[key]=value;persist(key==="companyType"||key==="audienceType");onchange?.();if(["audienceType","audienceScope","desiredOutcome","priceImportance","reliabilityImportance","speedImportance","audienceSource"].includes(key))refreshAudienceProfile();});row.append(lab);});if(optional){const clear=btn(c().clear,()=>{draft[key]=multi?[]:"";persist(key==="companyType"||key==="audienceType");renderStep();});clear.className="tertiary-link";fs.append(clear);}return fs;};
  const entryScreens = ["account-type", "account-registration", "payment-details", "welcome", "social-profiles", "wizard"];
  function updatePreviewRoute(screen) {
    const stage = screen === "account-type" ? "plans"
      : screen === "account-registration" ? "account"
      : screen === "payment-details" ? "payment"
      : "company";
    const planChosen = Boolean(selectedPlan());
    const paymentReached = planChosen && draft.accountType !== "starter" &&
      (["payment-details", "welcome", "social-profiles"].includes(draft.entryStage) || draft.wizardStarted);
    const companyReached = planChosen &&
      (["welcome", "social-profiles"].includes(draft.entryStage) || draft.wizardStarted);
    document.querySelectorAll("[data-preview-stage]").forEach(button => {
      const target = button.dataset.previewStage;
      button.disabled = target === "account" ? !planChosen
        : target === "payment" ? !paymentReached
        : target === "company" ? !companyReached : false;
      if (target === stage) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
  }
  function showScreen(screen, focus = false) {
    entryScreens.forEach(id => { $(id).hidden = id !== screen; });
    updatePreviewRoute(screen);
    if (focus) $(screen).querySelector("h1")?.focus({ preventScroll: true });
    if (screen !== "wizard") window.scrollTo(0, 0);
  }
  function showWizard() {
    showScreen("wizard");
    renderStep();
  }
  function updateSave(){const b=$("save-company-draft");if(b)b.disabled=!draft.companyName.trim();}
  function saveDraft(){if(!draft.companyName.trim()){$("saved-status").textContent=c().nameRequired;return;}draft.companyBible.status="Draft";persist();$("saved-status").textContent=c().savedCompany;}
  function updateConfirm(){const b=$("confirm-company-profile"),s=$("company-confirmation-status");if(!b||!s)return;const fields=[["companyName",c().companyName],["description",c().description],["companyType",c().offerType],["customer",c().audienceType]],missing=fields.filter(([key])=>!String(key==="customer"?audienceText():draft[key]||"").trim()).map(([,name])=>name);b.disabled=!coreComplete()||isConfirmed();b.textContent=isConfirmed()?c().confirmedButton:confirmation()?c().reconfirm:c().confirm;s.textContent=isConfirmed()?`${c().confirmedAt}: ${new Date(confirmation().confirmedAt).toLocaleString(lang())}`:`${c().awaiting}${missing.length?` · ${c().coreNeeds}: ${missing.join(", ")}`:""}`;}
  function confirmCompany(){if(!coreComplete()){$("saved-status").textContent=c().needsConfirmation;return;}draft.companyBible.confirmations.push({values:coreValues(),revision:draft.companyBible.version,confirmedAt:new Date().toISOString(),context:"local-preview"});persist();renderStep();$("saved-status").textContent=c().confirmed;}
  function nav(){const host=$("stepper");host.replaceChildren();c().steps.forEach((name,i)=>{const b=btn("",()=>{if(i<=draft.step){draft.step=i;persist();renderStep();}});b.disabled=i>draft.step;b.setAttribute("aria-current",draft.step===i?"step":"false");b.setAttribute("aria-label",`${i+1}. ${name}`);b.append(el("span","step-number",String(i+1)),el("span","step-label",name));host.append(b);});}
  function appendReturn(host){if(draft.returnToReview)host.append(btn(c().returnReview,()=>{draft.returnToReview=false;draft.step=4;persist();renderStep();$("step-title").focus();}));}
  function editTo(step,selector){draft.step=step;draft.returnToReview=true;persist();renderStep();requestAnimationFrame(()=>{const target=$("step-content").querySelector(selector);if(target?.closest("details"))target.closest("details").open=true;target?.focus();});}
  function renderCompany(host){
    host.append(input("companyName",c().companyName,{core:true,id:"business-name"}));
    host.append(input("description",c().description,{area:true,core:true}));
    host.append(choiceGroup(c().offerType,"companyType",[["products",c().product],["services",c().service],["both",c().both]]));
    renderAudience(host);
    const details=el("details","disclosure"),summary=el("summary","",c().moreCompany);details.open=Boolean(draft.industry||draft.industryOther||draft.yearEstablished||draft.founders||draft.employeeCount||draft.website);details.append(summary);
    const ind=document.createElement("input");ind.setAttribute("list","industry-options");ind.className="industry-choice";ind.value=draft.industry==="Other"?draft.industryOther:draft.industry;ind.placeholder=c().industryPlaceholder;ind.setAttribute("aria-label",c().industry);const options=el("datalist");options.id="industry-options";c().industries.forEach(x=>{const o=el("option");o.value=x;options.append(o);});ind.addEventListener("input",()=>{const val=ind.value,all=[...translations.en.industries,...translations.es.industries];draft.industry=all.includes(val)?(val===translations.en.other||val===translations.es.other?"Other":val):(val?"Other":"");draft.industryOther=draft.industry==="Other"&&val!==translations.en.other&&val!==translations.es.other?val:"";persist();});details.append(label(c().industry,ind),options);
    details.append(input("yearEstablished",c().yearEstablished,{type:"number",min:0,id:"year-established"}),input("founders",c().founders,{id:"company-founders"}),input("employeeCount",c().employeeCount,{type:"number",min:0,id:"employee-count"}),input("website",c().website,{type:"url",id:"company-website"}));host.append(details);
    const save=btn(c().save,saveDraft,"primary-link");save.id="save-company-draft";host.append(save);updateSave();
  }
  function colorHex(r,g,b){return `#${[r,g,b].map(x=>Math.round(x).toString(16).padStart(2,"0")).join("")}`;}
  function analyzeLogo(file){if(!file)return;const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{try{const cv=document.createElement("canvas"),ctx=cv.getContext("2d");cv.width=cv.height=48;ctx.drawImage(img,0,0,48,48);const data=ctx.getImageData(0,0,48,48).data,bins=new Map();for(let i=0;i<data.length;i+=16){if(data[i+3]<128)continue;const hex=colorHex(Math.min(255,Math.round(data[i]/32)*32),Math.min(255,Math.round(data[i+1]/32)*32),Math.min(255,Math.round(data[i+2]/32)*32));bins.set(hex,(bins.get(hex)||0)+1);}suggestedPalette=[...bins].sort((a,b)=>b[1]-a[1]).map(([hex])=>hex).slice(0,6);renderStep();}finally{URL.revokeObjectURL(url);}};img.onerror=()=>URL.revokeObjectURL(url);img.src=url;}
  function renderBrand(host){
    const name=el("p","step-hint",c().brandNameHint);host.append(name);const brandName=el("div","inline-name");brandName.append(el("strong","",c().brandName),el("span","",draft.sameName?(draft.companyName||c().empty):draft.brandName));host.append(brandName);
    const change=el("details","disclosure");change.open=!draft.sameName;change.append(el("summary","",c().differentName));change.append(input("brandName",c().brandName));const custom=btn(c().differentName,()=>{draft.sameName=false;if(!draft.brandName)draft.brandName=draft.companyName;persist();renderStep();});if(draft.sameName)change.append(custom);else{const use=btn(c().brandNameHint,()=>{draft.sameName=true;persist();renderStep();});change.append(use);}host.append(change);
    const group=el("fieldset","brand-colors"),legend=el("legend","",c().colors);group.append(legend);const upload=document.createElement("input");upload.type="file";upload.accept="image/*";upload.setAttribute("aria-label",c().logo);upload.addEventListener("change",()=>analyzeLogo(upload.files?.[0]));group.append(label(c().logo,upload),el("p","field-hint",c().logoHelp));
    if(suggestedPalette.length){const sug=el("div","color-suggestions");sug.append(el("p","field-hint",c().suggestions));const row=el("div","color-row");suggestedPalette.forEach(color=>row.append(colorButton(color,true)));sug.append(row);group.append(sug);}
    const selected=el("div","selected-colors");draft.palette.forEach((color,index)=>{const item=el("div","selected-color"),swatch=el("span","color-dot");swatch.style.setProperty("--swatch",color);item.append(swatch,el("span","",color.toUpperCase()),colorInput(index));const remove=btn(c().removeColor,()=>{draft.palette.splice(index,1);persist();renderStep();});remove.setAttribute("aria-label",`${c().removeColor} ${color}`);item.append(remove);selected.append(item);});group.append(selected);
    const addRow=el("div","add-color-row"),picker=document.createElement("input");picker.type="color";picker.value="#526cff";picker.setAttribute("aria-label",c().pickColor);const add=btn(c().addColor,()=>addColor(picker.value));addRow.append(picker,add);group.append(addRow);host.append(group);
    const voiceStatus=el("p","field-hint voice-answer",draft.formality?c()[draft.formality]:draft.legacyFormality!==null&&draft.legacyFormality!==undefined?c().legacyNote:c().unanswered);host.append(voiceStatus);
    if(draft.tones.length){const savedTones=draft.tones.map(t=>({friendly:lang()==="es"?"Amigable":"Friendly",professional:lang()==="es"?"Profesional":"Professional",playful:lang()==="es"?"Divertido":"Playful"}[t]||t)).join(", ");host.append(el("p","field-hint",`${c().legacyToneLabel}: ${savedTones}`));}
    host.append(choiceGroup(c().tone,"formality",[["casual",c().casual],["mostlyCasual",c().mostlyCasual],["balanced",c().balanced],["mostlyFormal",c().mostlyFormal],["formal",c().formal]],{optional:true,onchange:()=>{voiceStatus.textContent=c()[draft.formality]||c().unanswered;}}));
    const sub=el("details","disclosure"),sum=el("summary","",c().brandDetails);sub.open=Boolean(draft.visualStyle||draft.pricePosition||draft.approach);sub.append(sum);
    [["visualStyle",c().visualStyle,[["minimal",c().minimal],["mostlyMinimal",c().mostlyMinimal],["balanced",c().balanced],["mostlyExpressive",c().mostlyExpressive],["expressive",c().expressive]]],["pricePosition",c().pricePosition,[["lowCost",c().lowCost],["affordable",c().affordable],["midRange",c().midRange],["premium",c().premium],["luxury",c().luxury]]],["approach",c().approach,[["traditional",c().traditional],["mostlyTraditional",c().mostlyTraditional],["balanced",c().balanced],["mostlyInnovative",c().mostlyInnovative],["innovative",c().innovative]]]].forEach(([key,title,items])=>{sub.append(choiceGroup(title,key,items,{optional:true}));});host.append(sub);
  }
  function addColor(color){if(!draft.palette.includes(color)){draft.palette.push(color);persist();renderStep();}}
  function colorInput(index){const i=document.createElement("input");i.type="color";i.value=draft.palette[index];i.setAttribute("aria-label",`${c().pickColor} ${index+1}`);i.addEventListener("input",()=>{draft.palette[index]=i.value.toUpperCase();persist();const item=i.closest(".selected-color");item.querySelector("span:nth-child(2)").textContent=i.value.toUpperCase();item.querySelector(".color-dot").style.setProperty("--swatch",i.value);});return i;}
  function colorButton(color){const b=el("button","color-swatch");b.type="button";b.style.setProperty("--swatch",color);b.setAttribute("aria-label",`${c().addColor} ${color}`);b.addEventListener("click",()=>addColor(color));return b;}
  function renderAudience(host){
    const typeItems=[["individuals",c().individuals],["businesses",c().businesses],["both",c().audienceBoth],["other",c().other]];
    host.append(choiceGroup(c().audienceType,"audienceType",typeItems,{onchange:()=>{if(draft.audienceType)draft.customer=draft.audienceSpecific;}}));
    host.append(input("audienceSpecific",c().beSpecific,{placeholder:c().audienceType?c().beSpecific:"" ,core:true,id:"audience-specific"}));
    host.append(choiceGroup(c().whichCustomers,"audienceScope",[["today",c().current],["want",c().wantReach],["both",c().bothCustomers]],{optional:true}));
    const outcomeOptions=[["saveTime",c().saveTime],["saveMoney",c().saveMoney],["reliableResults",c().reliableResults],["reduceRisk",c().reduceRisk],["other",c().otherOutcome]];
    const outcomeCustom=el("div","custom-outcome");outcomeCustom.id="outcome-custom";outcomeCustom.hidden=draft.desiredOutcome!=="other"&&!draft.outcomeOther;outcomeCustom.append(input("outcomeOther",c().outcomePlaceholder));
    const outcome=choiceGroup(c().whatWant,"desiredOutcome",outcomeOptions,{optional:true,onchange:()=>{if(draft.desiredOutcome!=="other")draft.outcomeOther="";outcomeCustom.hidden=draft.desiredOutcome!=="other";}});host.append(outcome,outcomeCustom);
    const scaleItems=["unknown","slightly","important","decisive"].map(v=>[v,c()[v]]);
    ["price","reliability","speed"].forEach((key)=>{const prop=`${key}Importance`,items=scaleItems.map(([v,caption])=>[v,caption]);host.append(choiceGroup(`${c().matters} ${c()[key]}`,prop,items,{optional:true}));});
    host.append(choiceGroup(c().based,"audienceSource",[["estimate",c().estimate],["conversations",c().conversations],["sales",c().sales],["survey",c().survey],["mixed",c().mixed]],{optional:true}));
    refreshAudienceProfile();
  }
  function refreshAudienceProfile(){const host=$("step-content");if(!host||draft.step!==0)return;let profile=host.querySelector("#audience-profile");const value=audienceProfile();if(!value){profile?.remove();return;}if(!profile){profile=el("p","audience-profile");profile.id="audience-profile";host.append(profile);}profile.textContent=value;}
  function outcomeText(){if(draft.desiredOutcome==="other")return draft.outcomeOther.trim();const mapping={saveTime:c().saveTime,saveMoney:c().saveMoney,reliableResults:c().reliableResults,reduceRisk:c().reduceRisk};return mapping[draft.desiredOutcome]||String(draft.desiredOutcome||"").trim();}
  function sourceLead(){return ({estimate:c().sourceEstimate,conversations:c().sourceConversations,sales:c().sourceSales,survey:c().sourceSurvey,mixed:c().sourceMixed})[draft.audienceSource]||c().sourceUnspecified;}
  function audienceProfile(){
    const who=draft.audienceSpecific||(!draft.audienceType?draft.customer:"")||({individuals:c().individuals,businesses:c().businesses,both:c().audienceBoth,other:c().other})[draft.audienceType]||"";const scope=({today:c().currentText,want:c().wantText,both:c().bothText})[draft.audienceScope];const outcome=outcomeText();const factors=[];
    for(const key of ["price","reliability","speed"]){const value=draft[`${key}Importance`];if(value&&value!=="unknown"){const spanishNoun={price:"el precio",reliability:"la confiabilidad",speed:"la rapidez"}[key];const spanishValue=value==="decisive"?"decisiva":c()[value].toLowerCase();factors.push(lang()==="en"?`${c()[key].toLowerCase()} is ${c()[value].toLowerCase()}`:`${spanishNoun} es ${spanishValue}`);}}
    if(!who&&!scope&&!outcome&&!factors.length)return "";
    const statements=[];if(lang()==="en"){if(who&&scope)statements.push(`${who} ${scope}.`);else if(who)statements.push(who+".");else if(scope)statements.push(scope.charAt(0).toUpperCase()+scope.slice(1)+".");}else{if(who&&scope)statements.push(`Para “${who}”, indicas que ${scope}.`);else if(who)statements.push(`La audiencia indicada es “${who}”.`);else if(scope)statements.push(`Indicas que ${scope}.`);}
    const details=[];if(outcome)details.push(lang()==="en"?`they want to ${outcome.toLowerCase()}`:`buscan ${outcome.toLowerCase()}`);if(factors.length)details.push(factors.map(item=>lang()==="en"?`that ${item}`:`que ${item}`).join(lang()==="en"?" and ":" y "));
    if(details.length){let fragment=details.join(lang()==="en"?" and ":" y ");if(lang()==="en"){const lead=draft.audienceSource?`${sourceLead()} that `:`${sourceLead()}: `;statements.push(`${lead}${fragment}.`);}else{const lead=draft.audienceSource?`${sourceLead()} que `:`${sourceLead()}: `;statements.push(`${lead}${fragment}.`);}}
    else if(draft.audienceSource)statements.push(sourceLead()+".");
    return statements.join(" ");
  }
  function renderOfferings(host){
    const hint=el("p","step-hint",c().offeringHint);host.append(hint);const list=el("div","offering-list");
    draft.offerings.forEach((item,index)=>{const card=el("section","offering-card"),row=el("div","offering-row"),name=document.createElement("input"),kind=document.createElement("select");
      const options=[["",c().chooseType],["product",c().product],["service",c().service]];options.forEach(([v,t])=>{const o=el("option","",t);o.value=v;kind.append(o);});kind.value=item.kind||"";kind.setAttribute("aria-label",`${c().chooseType} ${index+1}`);kind.addEventListener("change",()=>{item.kind=kind.value;name.placeholder=item.kind==="service"?c().serviceName:c().productName;name.setAttribute("aria-label",`${item.kind==="service"?c().serviceName:c().productName} ${index+1}`);persist();});
      name.value=item.name||"";name.placeholder=item.kind==="service"?c().serviceName:item.kind==="product"?c().productName:c().productName;name.setAttribute("aria-label",`${item.kind==="service"?c().serviceName:c().productName} ${index+1}`);name.addEventListener("input",()=>{item.name=name.value;persist();});
      row.append(kind,name,btn(c().remove,()=>{draft.offerings.splice(index,1);persist();renderStep();},"secondary-link remove-offering"));card.append(row);const more=el("details","offering-detail"),summary=el("summary","",c().difference);more.append(summary);const fact=document.createElement("textarea");fact.value=item.difference||"";fact.placeholder=c().differenceHint;fact.setAttribute("aria-label",c().difference);fact.addEventListener("input",()=>{item.difference=fact.value;persist();});more.append(fact);card.append(more);list.append(card);
    });host.append(list);
    const add=(kind)=>{draft.offerings.push({id:id(),kind,name:"",difference:"",photos:[]});persist();renderStep();requestAnimationFrame(()=>$("step-content").querySelector(".offering-card:last-of-type input")?.focus());};
    const first=draft.companyType==="services"?"service":"product",second=first==="service"?"product":"service";
    const firstButton=btn(`+ ${first==="service"?c().addService:c().addProduct}`,()=>add(first),"primary-link");firstButton.id="add-offering";host.append(firstButton,btn(`+ ${second==="service"?c().addService:c().addProduct}`,()=>add(second)));
  }
  function addValues(host,key,title,placeholder){const values=draft[key],chips=el("div","entry-list");values.forEach((value,index)=>{const chip=el("span","entry-chip",value);chip.append(btn("×",()=>{draft[key].splice(index,1);persist();renderStep();}));chip.lastChild.setAttribute("aria-label",`${c().remove}: ${value}`);chips.append(chip);});host.append(label(title,chips));const field=document.createElement("input");field.placeholder=placeholder;field.setAttribute("aria-label",placeholder);const add=btn(`+ ${key==="languages"?c().addLanguage:c().addArea}`,()=>{const val=field.value.trim(),exists=values.some(x=>x.toLocaleLowerCase()===val.toLocaleLowerCase());if(val&&!exists){values.push(val);persist();renderStep();}});field.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();add.click();}});host.append(label(placeholder,field),add);}
  function updateTimeframe(){const f=$("timeframe-field");if(f)f.hidden=!draft.goal.trim();}
  function renderContext(host){
    host.append(choiceGroup(c().delivery,"delivery",[["online",c().online],["inPerson",c().inPerson],["both",c().deliveryBoth]],{optional:true}));
    host.append(choiceGroup(c().reach,"reachLevels",[["local",c().local],["regional",c().regional],["nationwide",c().nationwide],["international",c().international]],{multi:true}));
    addValues(host,"serviceAreas",c().areas,c().areaPlaceholder);host.append(input("location",c().address,{id:"business-address"}),input("representative",c().representative,{id:"main-representative"}));
    host.append(choiceGroup(c().languages,"languages",[["English",c().english],["Spanish",c().spanish],["__other__",c().languageOther]],{multi:true,onchange:()=>renderStep()}));
    const custom=draft.languages.filter(v=>!['English','Spanish','Inglés','Español','__other__'].includes(v));custom.forEach((value,index)=>{const chip=el("div","entry-chip",value);chip.append(btn("×",()=>{draft.languages=draft.languages.filter(x=>x!==value);persist();renderStep();}));chip.lastChild.setAttribute("aria-label",`${c().remove}: ${value}`);host.append(chip);});
    if(draft.languages.includes("__other__")||custom.length){const field=document.createElement("input");field.id="custom-language-name";field.placeholder=c().languageName;field.setAttribute("aria-label",c().languageName);host.append(label(c().languageName,field));const add=btn(`+ ${c().addLanguage}`,()=>{const value=field.value.trim(),exists=draft.languages.some(v=>v.toLocaleLowerCase()===value.toLocaleLowerCase());if(value&&!exists){draft.languages.push(value);persist();renderStep();}});field.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();add.click();}});host.append(add);}
    host.append(input("goal",c().goal,{id:"marketing-goal"}));const timeframe=choiceGroup(c().timeframe,"goalTimeframe",[["nextMonth",c().nextMonth],["nextQuarter",c().nextQuarter],["noDate",c().noDate]],{optional:true});timeframe.id="timeframe-field";timeframe.hidden=!draft.goal.trim();host.append(timeframe);
  }
  function reviewGroups(){
    const industry=draft.industry==="Other"?draft.industryOther:draft.industry,offerings=draft.offerings.filter(o=>String(o.name||"").trim()).map(o=>`${o.kind==="service"?c().service:o.kind==="product"?c().product:c().chooseType}: ${o.name}${o.difference?` — ${o.difference}`:""}`).join("\n");
    const languages=draft.languages.filter(v=>v!=="__other__").map(v=>({English:c().english,Spanish:c().spanish,Inglés:c().english,Español:c().spanish})[v]||v).join(", ");
    const legacy= draft.legacyFormality!==null&&draft.legacyFormality!==undefined ? c().legacyNote : "";
    const voice=[draft.tones.map(t=>({friendly:lang()==="es"?"Amigable":"Friendly",professional:lang()==="es"?"Profesional":"Professional",playful:lang()==="es"?"Divertido":"Playful"}[t]||t)).join(", "),legacy,draft.visualStyle?`${c().visualStyle}: ${c()[draft.visualStyle]||draft.visualStyle}`:"",draft.pricePosition?`${c().pricePosition}: ${c()[draft.pricePosition]||draft.pricePosition}`:"",draft.approach?`${c().approach}: ${c()[draft.approach]||draft.approach}`:""].filter(Boolean).join(" · ");
    const businessGaps=[...(draft.delivery?[]:[[c().delivery,"input[name=delivery]"]]),...(draft.reachLevels.length?[]:[[c().reach,"input[name=reachLevels]"]]),...(draft.serviceAreas.length?[]:[[c().areas,"input[placeholder]"]]),...(languages?[]:[[c().languages,"input[name=languages]"]]),...(draft.location?[]:[[c().address,"#business-address"]]),...(draft.representative?[]:[[c().representative,"#main-representative"]])];
    const audienceGaps=[...(!audienceText()?[[c().audienceType,"input[name=audienceType]"]]:[]),...(!draft.audienceScope?[[c().whichCustomers,"input[name=audienceScope]"]]:[]),...(!outcomeText()?[[c().whatWant,"input[name=desiredOutcome]"]]:[]),...(!draft.priceImportance?[[`${c().matters} ${c().price}`,"input[name=priceImportance]"]]:[]),...(!draft.reliabilityImportance?[[`${c().matters} ${c().reliability}`,"input[name=reliabilityImportance]"]]:[]),...(!draft.speedImportance?[[`${c().matters} ${c().speed}`,"input[name=speedImportance]"]]:[]),...(!draft.audienceSource?[[c().based,"input[name=audienceSource]"]]:[])];
    const offeringGaps=[...(draft.offerings.length?[]:[[c().offerings,"#add-offering"]]),...((draft.offerings.some(o=>String(o.name||"").trim()&&!String(o.difference||"").trim()))?[[c().difference,".offering-detail summary"]]:[])];
    const marketingGaps=[...(!draft.goal?[[c().goal,"#marketing-goal"]]:[]),...(draft.goal&&!draft.goalTimeframe?[[c().timeframe,"input[name=goalTimeframe]"]]:[])];
    return [
      {title:c().bCompany,step:0,selector:"#business-name",rows:[[c().companyName,draft.companyName],[c().description,draft.description],[c().offerType,draft.companyType?({products:c().product,services:c().service,both:c().both})[draft.companyType]:""],[c().industry,industry],[c().yearEstablished,draft.yearEstablished],[c().founders,draft.founders],[c().employeeCount,draft.employeeCount],[c().website,draft.website],[c().audienceType,audienceText()],[c().coreStatus,isConfirmed()?c().confirmedAt:c().awaiting]],gaps:[[c().industry,".industry-choice"],[c().yearEstablished,"#year-established"],[c().founders,"#company-founders"],[c().employeeCount,"#employee-count"],[c().website,"#company-website"]]},
      {title:c().bBrand,step:1,selector:"input[name=formality]",rows:[[c().brandName,draft.sameName?(draft.companyName||""):draft.brandName],[c().tone,draft.formality?c()[draft.formality]:""],[c().colors,draft.palette.join(", ")],[c().brandDetails,voice]],gaps:[[c().tone,"input[name=formality]"],[c().colors,"input[type=color]"]]},
      {title:c().bAudience,step:0,selector:"input[name=audienceType]",rows:[[c().audienceType,audienceText()],[c().whichCustomers,draft.audienceScope?({today:c().current,want:c().wantReach,both:c().bothCustomers})[draft.audienceScope]:""],[c().whatWant,outcomeText()],[`${c().matters} ${c().price}`,draft.priceImportance?c()[draft.priceImportance]:""],[`${c().matters} ${c().reliability}`,draft.reliabilityImportance?c()[draft.reliabilityImportance]:""],[`${c().matters} ${c().speed}`,draft.speedImportance?c()[draft.speedImportance]:""],[c().based,draft.audienceSource?c()[draft.audienceSource]:""],[c().profile,audienceProfile()]],gaps:audienceGaps},
      {title:c().bProducts,step:2,selector:"#add-offering",rows:[[c().offerings,offerings]],gaps:offeringGaps},
      {title:c().bBusiness,step:3,selector:"input[name=delivery]",rows:[[c().delivery,draft.delivery?c()[draft.delivery]:""],[c().reach,draft.reachLevels.map(x=>c()[x]).join(", ")],[c().areas,draft.serviceAreas.join(", ")],[c().languages,languages],[c().address,draft.location],[c().representative,draft.representative]],gaps:businessGaps},
      {title:c().bMarketing,step:3,selector:"#marketing-goal",rows:[[c().goal,draft.goal],[c().timeframe,draft.goalTimeframe?c()[draft.goalTimeframe]:""]],gaps:marketingGaps}
    ].map(group=>({...group,rows:group.rows.filter(([,value])=>String(value||"").trim())}));
  }
  function renderReview(host){
    reviewGroups().forEach(group=>{const card=el("section","review-bible"),header=el("header"),h=el("h3","",group.title);header.append(h,btn(c().edit,()=>editTo(group.step,group.selector)));card.append(header);if(group.rows.length){const dl=el("dl");group.rows.forEach(([name,value])=>{dl.append(el("dt","",name),el("dd","",value));});card.append(dl);}host.append(card);});
    const save=btn(c().save,saveDraft,"primary-link");save.id="save-company-draft";save.disabled=!draft.companyName.trim();host.append(save);const confirm=btn(c().confirm,confirmCompany,"primary-link");confirm.id="confirm-company-profile";host.append(confirm);const status=el("p","preview-footnote core-confirmation");status.id="company-confirmation-status";status.setAttribute("role","status");host.append(status);updateConfirm();
    const gaps=el("details","review-gaps"),summary=el("summary","",c().optionalGaps),list=el("ul");gaps.append(summary,list);reviewGroups().forEach(group=>group.gaps.forEach(([title,selector])=>{const li=el("li"),link=btn(`${title} — ${c().skipped}`,()=>editTo(group.step,selector));li.append(link);list.append(li);}));host.append(gaps);host.append(el("p","preview-footnote",c().legal),el("p","preview-footnote",c().localNote));
  }
  function renderStep(){
    draft.step=Math.max(0,Math.min(4,Number(draft.step)||0));nav();$("step-count").textContent=c().step(draft.step+1);$("step-title").textContent=draft.step===4?c().reviewTitle:c().steps[draft.step];const host=$("step-content");host.replaceChildren();host.className=draft.step===4?"":"step-fields";if(draft.returnToReview&&draft.step!==4)appendReturn(host);
    if(draft.step===0)renderCompany(host);if(draft.step===1)renderBrand(host);if(draft.step===2)renderOfferings(host);if(draft.step===3)renderContext(host);if(draft.step===4)renderReview(host);
    $("back").textContent=c().back;$("back").hidden=draft.step===0;$("next").className="primary-link";$("next").textContent=draft.step===3?c().review:c().continue;$("next").hidden=draft.step===4;$("saved-status").textContent="";
  }
  const planCards = Array.from(document.querySelectorAll("[data-plan-card]"));
  const selectedPlan = () => planCards.find(card => card.dataset.planCard === draft.accountType);
  const priceLabel = amount => "$" + new Intl.NumberFormat(lang() === "es" ? "es-MX" : "en", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2
  }).format(amount);

  function refreshPrices() {
    const annual = draft.billing === "annual";
    document.querySelectorAll("[data-billing]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.billing === (annual ? "annual" : "monthly")));
    });
    planCards.forEach(card => {
      const price = card.querySelector("[data-price-monthly]");
      const monthly = Number(price.dataset[annual ? "priceAnnual" : "priceMonthly"]);
      price.textContent = monthly === 0 ? (lang() === "es" ? "Gratis" : "Free") : priceLabel(monthly);
      const annualTotal = card.querySelector("[data-annual-total]");
      if (!annualTotal) return;
      const yearly = Math.round(Number(price.dataset.priceAnnual) * 100) * 12 / 100;
      annualTotal.hidden = !annual;
      annualTotal.textContent = lang() === "es" ? `${priceLabel(yearly)} al año` : `${priceLabel(yearly)} billed yearly`;
      if (card === selectedPlan()) {
        const plan = card.querySelector("h2").textContent;
        const interval = annual ? (lang() === "es" ? "al año" : "/ year") : (lang() === "es" ? "al mes" : "/ month");
        $("payment-summary").textContent = `${plan} · ${priceLabel(annual ? yearly : monthly)} ${interval}`;
      }
    });
  }

  function advanceEntry(screen) {
    draft.entryStage = screen;
    persist();
    showScreen(screen, true);
  }

  document.querySelectorAll("[data-preview-stage]").forEach(button => button.addEventListener("click", () => {
    const stage = button.dataset.previewStage;
    if (stage === "plans") advanceEntry("account-type");
    else if (stage === "account" && selectedPlan()) advanceEntry("account-registration");
    else if (stage === "payment" && button.disabled === false) advanceEntry("payment-details");
    else if (stage === "company" && button.disabled === false) {
      if (draft.wizardStarted) {
        draft.entryStage = "welcome";
        persist();
        showWizard();
        $("step-title").focus();
      } else advanceEntry("welcome");
    }
  }));

  document.querySelectorAll("[data-billing]").forEach(button => button.addEventListener("click", () => {
    draft.billing = button.dataset.billing;
    persist();
    refreshPrices();
  }));
  document.querySelectorAll("[data-select-plan]").forEach(button => button.addEventListener("click", () => {
    draft.accountType = button.dataset.selectPlan;
    $("preview-registration").reset();
    validateRegistrationPasswords();
    resetPayment();
    refreshPrices();
    advanceEntry("account-registration");
  }));
  document.querySelector("[data-back-to-plans]").addEventListener("click", () => {
    $("preview-registration").reset();
    validateRegistrationPasswords();
    advanceEntry("account-type");
  });
  $("back-to-registration").addEventListener("click", () => {
    $("preview-registration").reset();
    validateRegistrationPasswords();
    resetPayment();
    advanceEntry("account-registration");
  });
  const registrationPassword = $("preview-password");
  const registrationConfirmation = $("preview-password-confirmation");

  function validateRegistrationPasswords() {
    const password = registrationPassword.value;
    const meetsRequirements = /\p{Lu}/u.test(password) && /\p{Ll}/u.test(password) &&
      /\p{Nd}/u.test(password) && /[\p{P}\p{S}]/u.test(password);
    const requirements = lang() === "es" ? "Usa al menos una letra mayúscula, una minúscula, un número y un carácter especial." : "Use at least one uppercase letter, lowercase letter, number, and special character.";
    const mismatch = lang() === "es" ? "Las contraseñas no coinciden." : "Passwords do not match.";
    registrationPassword.setCustomValidity(password && !meetsRequirements ? requirements : "");
    registrationConfirmation.setCustomValidity(
      registrationConfirmation.value && registrationConfirmation.value !== password ? mismatch : ""
    );
  }
  registrationPassword.addEventListener("input", validateRegistrationPasswords);
  registrationConfirmation.addEventListener("input", validateRegistrationPasswords);
  $("preview-registration").addEventListener("submit", event => {
    event.preventDefault();
    validateRegistrationPasswords();
    if (!selectedPlan() || !event.currentTarget.reportValidity()) return;
    event.currentTarget.reset();
    validateRegistrationPasswords();
    advanceEntry(draft.accountType === "starter" ? "welcome" : "payment-details");
  });

  const paymentMessages = {
    "Enter the cardholder name.": "Ingresa el nombre del titular de la tarjeta.",
    "Enter a valid card number.": "Ingresa un número de tarjeta válido.",
    "Enter a valid expiration date (MM/YY).": "Ingresa una fecha de vencimiento válida (MM/AA).",
    "The card has expired.": "La tarjeta ha vencido.",
    "Enter a 4-digit security code.": "Ingresa un código de seguridad de 4 dígitos.",
    "Enter a 3-digit security code.": "Ingresa un código de seguridad de 3 dígitos.",
    "Enter a 3- or 4-digit security code.": "Ingresa un código de seguridad de 3 o 4 dígitos.",
    "Enter a valid postal code using 2 to 10 letters or numbers.": "Ingresa un código postal válido de 2 a 10 letras o números.",
  };

  const paymentForm = $("preview-payment");
  const paymentField = key => paymentForm.querySelector(`[data-payment-field="${key}"]`);

  function passesCardChecksum(digits) {
    let sum = 0;
    for (let index = digits.length - 1; index >= 0; index--) {
      let digit = Number(digits[index]);
      if ((digits.length - index) % 2 === 0) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
    }
    return sum % 10 === 0;
  }

  function expirationError(expiration) {
    const parts = /^(0[1-9]|1[0-2])\s*\/?\s*(\d{2}|\d{4})$/.exec(expiration);
    if (!parts) return "Enter a valid expiration date (MM/YY).";
    const month = Number(parts[1]);
    const year = Number(parts[2]) + (parts[2].length === 2 ? 2000 : 0);
    const now = new Date();
    if (year * 12 + month < now.getFullYear() * 12 + now.getMonth() + 1) {
      return "The card has expired.";
    }
    return "";
  }

  function validatePayment() {
    const holder = paymentField("holder");
    const number = paymentField("number");
    const expiry = paymentField("expiry");
    const cvv = paymentField("cvv");
    const postal = paymentField("postal");
    const formattedNumber = number.value.trim();
    const digits = formattedNumber.replace(/[ -]/g, "");
    const validNumber = /^\d+(?:[ -]\d+)*$/.test(formattedNumber) && /^\d{13,19}$/.test(digits) &&
      !/^(\d)\1+$/.test(digits) && passesCardChecksum(digits);
    const americanExpress = validNumber && /^3[47]\d{13}$/.test(digits);
    const visa = validNumber && digits.startsWith("4");
    const cvvDigits = cvv.value.trim();
    const validCvv = /^\d{3,4}$/.test(cvvDigits) &&
      (!americanExpress || cvvDigits.length === 4) && (!visa || cvvDigits.length === 3);
    const cvvError = americanExpress ? "Enter a 4-digit security code."
      : visa ? "Enter a 3-digit security code." : "Enter a 3- or 4-digit security code.";
    const code = postal.value.trim();
    const validPostal = /^[\p{L}\p{N}]+(?:[ -][\p{L}\p{N}]+)*$/u.test(code) &&
      /^[\p{L}\p{N}]{2,10}$/u.test(code.replace(/[ -]/g, ""));
    const errors = [
      [holder, holder.value.trim() ? "" : "Enter the cardholder name."],
      [number, validNumber ? "" : "Enter a valid card number."],
      [expiry, expirationError(expiry.value.trim())],
      [cvv, validCvv ? "" : cvvError],
      [postal, validPostal ? "" : "Enter a valid postal code using 2 to 10 letters or numbers."],
    ];
    errors.forEach(([input, error]) => {
      input.setCustomValidity(input.value && error ? (lang() === "es" ? paymentMessages[error] : error) : "");
    });
  }

  function resetPayment() {
    paymentForm.reset();
    validatePayment();
  }

  paymentForm.addEventListener("input", validatePayment);

  paymentForm.addEventListener("submit", event => {
    event.preventDefault();
    validatePayment();
    if (draft.entryStage !== "payment-details" || !selectedPlan() || draft.accountType === "starter" || !event.currentTarget.reportValidity()) return;
    resetPayment();
    advanceEntry("welcome");
  });
  $("start-manual").addEventListener("click",()=>{
    draft.wizardStarted = true;
    draft.entryStage = "welcome";
    persist();
    showWizard();
    $("step-title").focus();
  });
  const sourceWebsite = $("source-website");
  const sampleConnections = draft.sampleConnections;
  function renderSampleConnections() {
    for (const key of ["facebook", "instagram"]) {
      const connection = sampleConnections[key];
      const button = document.querySelector(`[data-channel-toggle="${key}"]`);
      const action = connection ? c().disconnect : c().connect;
      button.textContent = action;
      button.setAttribute("aria-label", `${action} · ${c()[key === "facebook" ? "sourceFacebook" : "sourceInstagram"]}`);
      $(`source-${key}-detail`).textContent = connection ? (key === "facebook" ? "GoodMarketing" : "usegoodmarketing") : c().disconnected;
    }
  }
  function validateSourceWebsite() {
    const value = sourceWebsite.value.trim();
    const valid = !value || (/^https?:\/\//i.test(value) && !sourceWebsite.validity.typeMismatch);
    sourceWebsite.setCustomValidity(valid ? "" : c().sourceUrlError);
    return valid;
  }
  sourceWebsite.value = draft.sourceWebsite || "";
  sourceWebsite.addEventListener("input", () => {
    draft.sourceWebsite = sourceWebsite.value;
    validateSourceWebsite();
    persist();
  });
  document.querySelectorAll("[data-channel-toggle]").forEach(button => button.addEventListener("click", () => {
    const key = button.dataset.channelToggle;
    sampleConnections[key] = !sampleConnections[key];
    persist();
    renderSampleConnections();
  }));
  function beginCompanySetup(importDetails) {
    const website = sourceWebsite.value.trim();
    if (importDetails) {
      const sample = {
        companyName: "Mar Studio",
        description: lang() === "es" ? "Estudio de diseño independiente para pequeñas empresas." : "Independent design studio for small businesses.",
        companyType: "services"
      };
      for (const [key, value] of Object.entries(sample)) if (!String(draft[key] || "").trim()) draft[key] = value;
      if (website) draft.website = website;
      draft.companyBible.status = "Draft";
    }
    draft.wizardStarted = true;
    draft.entryStage = "welcome";
    persist();
    showWizard();
    $("step-title").focus();
  }
  $("start-import").addEventListener("click", () => {
    draft.entryStage = "social-profiles";
    sourceWebsite.value = draft.sourceWebsite || "";
    renderSampleConnections();
    persist();
    showScreen("social-profiles", true);
  });
  $("back-to-start").addEventListener("click", () => {
    draft.entryStage = "welcome";
    persist();
    showScreen("welcome", true);
  });
  $("preview-import").addEventListener("click", () => {
    if (!validateSourceWebsite() || !sourceWebsite.reportValidity()) return;
    draft.sourceWebsite = sourceWebsite.value.trim();
    beginCompanySetup(Boolean(draft.sourceWebsite || Object.values(sampleConnections).some(Boolean)));
  });
  sourceWebsite.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      $("preview-import").click();
    }
  });
  $("skip-sources").addEventListener("click", () => beginCompanySetup(false));
  $("clear-draft").addEventListener("click",()=>{if(!window.confirm(c().clearConfirm))return;try{localStorage.removeItem(STORAGE_KEY);}catch{}draft=clean();refreshPrices();showScreen("account-type", true);});
  $("back").addEventListener("click",()=>{draft.step=Math.max(0,draft.step-1);persist();renderStep();$("step-title").focus();});
  $("next").addEventListener("click",()=>{draft.step=Math.min(4,draft.step+1);draft.returnToReview=false;persist();renderStep();$("step-title").focus();});
  document.addEventListener("goodmarketing:language-change",()=>{validateRegistrationPasswords();validatePayment();validateSourceWebsite();renderSampleConnections();if(!$("wizard").hidden)renderStep();refreshPrices();});
  refreshPrices();
  renderSampleConnections();
  if (draft.wizardStarted && ["welcome", "social-profiles"].includes(draft.entryStage)) showWizard();
  else if (selectedPlan() && draft.entryStage === "welcome") showScreen("welcome");
  else if (selectedPlan() && draft.entryStage === "social-profiles") showScreen("social-profiles");
  else if (selectedPlan() && draft.entryStage === "payment-details" && draft.accountType !== "starter") showScreen("payment-details");
  else if (selectedPlan() && draft.entryStage !== "account-type") showScreen("account-registration");
  else showScreen("account-type");
})();
