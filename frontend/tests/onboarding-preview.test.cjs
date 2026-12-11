const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'onboarding-preview/index.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'onboarding-preview/preview.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'onboarding-preview/preview.css'), 'utf8');
const workspaceSetup = fs.readFileSync(path.join(root, 'workspace/onboarding/setup.js'), 'utf8');
const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
const companyTemplate = JSON.parse(fs.readFileSync(path.join(root, 'templates/bibles/company/profile.json'), 'utf8'));
const repositoryCompanyTemplate = JSON.parse(fs.readFileSync(path.join(root, '..', 'templates/bibles/company/profile.json'), 'utf8'));

test('onboarding preview stays signed out and local with import and manual entry paths', () => {
  assert.match(html, /href="\/workspace\/workspace\.css"/);
  assert.match(html, /src="\/onboarding-preview\/preview\.js\?v=\d+"/);
  assert.doesNotMatch(html, /auth\.js|workspace\/onboarding\/setup\.js|workspace\/workspace\.js/);
  assert.match(html, /id="start-manual"/);
  assert.match(html, /Import brand details/);
  assert.match(html, /Set up manually/);
  assert.doesNotMatch(html, /Set up with AI/);
  assert.match(script, /fetch\("\/templates\/bibles\/company\/profile\.json", \{ credentials: "omit" \}\)/);
  assert.match(script, /localStorage\.setItem\(STORAGE_KEY/);
  assert.doesNotMatch(script, /XMLHttpRequest|sendBeacon|GMAuth|openrouter|\/api\//i);
  assert.match(dockerfile, /COPY onboarding-preview \/usr\/share\/nginx\/html\/onboarding-preview/);
  assert.match(dockerfile, /COPY templates\/bibles\/company \/usr\/share\/nginx\/html\/templates\/bibles\/company/);
  assert.equal(companyTemplate.entityType, 'Company');
  assert.deepEqual(companyTemplate.coreFields.map((field) => field.key), ['commercialName', 'description', 'companyType', 'primaryCustomer']);
  assert.equal(companyTemplate.legalNameInference, false);
  assert.deepEqual(companyTemplate, repositoryCompanyTemplate);
});

test('Social Profiles carries an optional URL into the five-section Company Setup', () => {
  assert.match(html, /id="preview-route"/);
  for (const stage of ['plans', 'account', 'payment', 'company']) {
    assert.match(html, new RegExp(`data-preview-stage="${stage}"`));
  }
  assert.match(html, /href="\/login\/\?next=\/workspace\/" data-i18n data-en="Workspace"/);
  assert.match(html, /Choose a plan based on how you work/);
  assert.match(html, /Save 15% with annual billing\. Paid prices are per user\./);
  assert.match(html, /data-en="Choose Creator"/);
  assert.match(html, /data-en="Choose Marketing Plus"/);
  assert.match(script, /function updatePreviewRoute\(screen\)/);
  assert.match(script, /draft\.wizardStarted && \["welcome", "social-profiles"\]\.includes\(draft\.entryStage\)/);
  assert.match(html, /id="start-import"/);
  assert.match(html, /id="social-profiles"/);
  assert.match(html, /id="source-website" type="url"/);
  assert.match(html, /data-channel-toggle="facebook"/);
  assert.match(html, /data-channel-toggle="instagram"/);
  assert.match(html, /id="preview-import"/);
  assert.match(html, /id="skip-sources"/);
  assert.match(html, /id="back-to-start"/);
  assert.match(script, /sourceWebsite\.value = draft\.sourceWebsite \|\| ""/);
  assert.match(script, /draft\.sourceWebsite = sourceWebsite\.value/);
  assert.match(script, /draft\.website = website/);
  assert.match(script, /beginCompanySetup\(false\)/);
  assert.match(script, /sourceUrlError:/);
  assert.match(script, /steps:\["Company","Brand Identity","Products & Services","Locations","Review"\]/);
  assert.match(script, /steps:\["Empresa","Identidad de marca","Productos y servicios","Ubicaciones","Revisión"\]/);
  assert.match(script, /\[c\(\)\.website,draft\.website\]/);
  assert.match(css, /\.social-profiles/);
  assert.match(css, /@media\(max-width:440px\)/);
});

test('signed-in setup reuses Channels while onboarding is active', () => {
  assert.match(workspaceSetup, /channelsHost\.hidden = !draft\.mode/);
  assert.match(workspaceSetup, /if \(draft\.mode\) mountChannels\(\)/);
  assert.match(workspaceSetup, /fetch\("\/workspace\/channels\/"\)/);
  assert.match(workspaceSetup, /page\.querySelector\("\.accounts-panel"\)/);
  assert.match(workspaceSetup, /meta-channels\.js\?v=inline-onboarding/);
});

test('simulated registration and payment keep credentials ephemeral and validate five payment fields', () => {
  const payment = script.slice(script.indexOf('function validatePayment()'), script.indexOf('function resetPayment()'));
  for (const field of ['holder', 'number', 'expiry', 'cvv', 'postal']) {
    assert.match(payment, new RegExp(`paymentField\\("${field}"\\)`), `${field} has a validator`);
    assert.match(payment, new RegExp(`\\[${field},`), `${field} blocks submission when invalid`);
  }
  assert.match(payment, /passesCardChecksum\(digits\)/);
  assert.match(payment, /expirationError\(expiry\.value\.trim\(\)\)/);
  assert.match(payment, /validCvv/);
  assert.match(payment, /validPostal/);
  assert.match(script, /resetPayment\(\);\s*advanceEntry\("welcome"\)/);
  assert.doesNotMatch(script, /draft\.(?:email|password|passwordConfirmation|holder|number|expiry|cvv|postal)\s*=/);
  assert.doesNotMatch(script, /method:\s*["']POST["']/);
});

test('Company save accepts only a name while explicit confirmation keeps four core answers', () => {
  assert.match(script, /gm-manual-onboarding-preview-v1/);
  assert.match(script, /nameRequired:/);
  assert.match(script, /disabled=!draft\.companyName\.trim\(\)/);
  assert.match(script, /coreFields\.map\(/);
  assert.match(script, /confirmations\.push\(\{values:coreValues\(\),revision:draft\.companyBible\.version/);
  assert.match(script, /revision===draft\.companyBible\.version/);
  assert.match(script, /commercialName|primaryCustomer/);
  assert.match(script, /companyName:"Business name"/);
  assert.match(script, /offerType:"What do you offer\?"/);
  assert.match(script, /moreCompany:"More company details"/);
  const companyStep = script.slice(script.indexOf('function renderCompany('), script.indexOf('function colorHex('));
  const offeringsStep = script.slice(script.indexOf('function renderOfferings('), script.indexOf('function addValues('));
  assert.ok(companyStep.indexOf('input("companyName"') < companyStep.indexOf('input("description"'), 'business description follows business name');
  assert.ok(companyStep.indexOf('input("description"') < companyStep.indexOf('c().moreCompany'), 'business description is outside More company details');
  assert.match(companyStep, /choiceGroup\(c\(\)\.offerType/);
  assert.doesNotMatch(offeringsStep, /choiceGroup\(c\(\)\.offerType/);
  assert.match(html, /id="clear-draft"/);
});

test('additional company details are bilingual, optional, saved, and reviewed', () => {
  const companyStep = script.slice(script.indexOf('function renderCompany('), script.indexOf('function colorHex('));
  for (const field of [
    ['yearEstablished', 'Year established', 'Año de fundación', '#year-established'],
    ['founders', 'Founder(s)', 'Fundador(es)', '#company-founders'],
    ['employeeCount', 'Number of employees', 'Número de empleados', '#employee-count'],
    ['website', 'Website', 'Sitio web', '#company-website']
  ]) {
    const [key, en, es, selector] = field;
    assert.match(script, new RegExp(`${key}:""`));
    assert.ok(script.includes(`${key}:"${en}"`), `missing English label for ${key}`);
    assert.ok(script.includes(`${key}:"${es}"`), `missing Spanish label for ${key}`);
    assert.ok(companyStep.includes(`input("${key}"`), `${key} is rendered in Company details`);
    assert.ok(script.includes(`[c().${key},draft.${key}]`), `${key} appears in Company review`);
    assert.ok(script.includes(`[c().${key},"${selector}"]`), `${key} can be edited from optional gaps`);
  }
});

test('five bilingual Sol sections preserve audience and context answers', () => {
  assert.match(script, /steps:\["Company","Brand Identity","Products & Services","Locations","Review"\]/);
  assert.match(script, /steps:\["Empresa","Identidad de marca","Productos y servicios","Ubicaciones","Revisión"\]/);
  assert.match(script, /draft.step=\(\[0,1,0,2,3,4\]\[Math.max\(0,Math.min\(5,Number\(old.step\)\|\|0\)\)\]\)/);
  assert.match(script, /if\(draft.step===0\)renderCompany\(host\);if\(draft.step===1\)renderBrand\(host\);if\(draft.step===2\)renderOfferings\(host\);if\(draft.step===3\)renderContext\(host\);if\(draft.step===4\)renderReview\(host\)/);
  assert.match(script, /draft.step=4;persist\(\);renderStep\(\)/);
  assert.match(html, /Answer five short sections/);
  assert.match(html, /Responde cinco secciones breves/);
  for (const text of ['How do you sound?', 'Mostly casual', 'Balanced', 'Mostly formal', 'Visual style', 'Price position', 'Approach', 'Which customers?', 'What do they want?', 'What matters when they buy?', 'What are these answers based on?', 'Language name']) assert.ok(script.includes(text), `missing requested copy: ${text}`);
  for (const text of ['¿Cómo se expresa tu marca?', 'Mayormente informal', 'Equilibrada', 'Mayormente formal', '¿Qué clientes?', '¿Qué buscan?', '¿En qué se basan estas respuestas?', 'Nombre del idioma']) assert.ok(script.includes(text), `missing Spanish copy: ${text}`);
  assert.match(script, /function renderBrand\(/);
  assert.match(script, /function renderAudience\(/);
  assert.match(script, /function renderOfferings\(/);
  assert.match(script, /function renderContext\(/);
  assert.match(script, /function renderReview\(/);
  assert.match(script, /btn\(c\(\)\.returnReview/);
});

test('formality and audience migrations preserve old information without false defaults', () => {
  assert.match(script, /formality:null/);
  assert.match(script, /old\.formality===0\)draft\.formality="casual"/);
  assert.match(script, /old\.formality===4\)draft\.formality="formal"/);
  assert.match(script, /draft\.legacyFormality=old\.formality/);
  assert.match(script, /Previous tone choices|Tonos anteriores/);
  assert.match(script, /A previous voice answer is preserved/);
  assert.match(script, /draft\.tones=Array\.isArray\(old\.tones\)\?old\.tones:\(old\.tone\?\[old\.tone\]:\[\]\)/);
  assert.match(script, /draft\.audienceSpecific=old\.customer/);
  assert.match(script, /draft\.desiredOutcome="other";draft\.outcomeOther=String\(old\.desiredOutcome\)/);
  assert.match(script, /draft\.languages=\[\.\.\.new Set/);
  assert.match(script, /draft\.formality\?c\(\)\[draft\.formality\]:""/);
  assert.ok(script.includes("{products:c().product,services:c().service,both:c().both})[draft.companyType]"));
});

test('audience profile attributes claims and excludes unanswered buying factors', () => {
  assert.match(script, /function audienceProfile\(/);
  assert.match(script, /sourceEstimate:"You estimate"/);
  assert.match(script, /sourceConversations:"As you report it, customer conversations suggest"/);
  assert.match(script, /sourceUnspecified:"Source unspecified"/);
  assert.match(script, /value&&value!=="unknown"/);
  assert.match(script, /they want to \$\{outcome\.toLowerCase\(\)\}/);
  assert.match(script, /c\(\)\[key\]\.toLowerCase\(\)\} is \$\{c\(\)\[value\]\.toLowerCase\(\)\}/);
  assert.match(script, /audienceText\(\)/);
  assert.match(script, /audienceProfile\(\)/);
});

test('brand colors, repeatable offerings, languages, and review destinations remain editable', () => {
  for (const token of ['suggestedPalette', 'getImageData', 'colorButton(color)', 'function addColor', 'draft.palette.splice(index,1)', 'photos:[]', 'item.difference', 'draft.offerings.push', 'serviceAreas', 'goalTimeframe', 'custom-language-name', 'toLocaleLowerCase', '#add-offering']) assert.ok(script.includes(token), `missing preview feature: ${token}`);
  assert.match(script, /image is analyzed on this device and is not saved or uploaded/);
  assert.match(script, /\["visualStyle",c\(\)\.visualStyle/);
  assert.match(script, /\["pricePosition",c\(\)\.pricePosition/);
  assert.match(script, /\["approach",c\(\)\.approach/);
  assert.match(script, /\.closest\("details"\)\.open=true/);
  assert.match(script, /\$\("step-content"\)\.querySelector\(selector\)/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media\(max-width:520px\)/);
  assert.match(css, /\.review-gaps/);
});
