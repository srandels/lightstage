var Xt=Object.defineProperty;var Zt=Object.getOwnPropertyDescriptor;var m=(o,i,t,e)=>{for(var s=e>1?void 0:e?Zt(i,t):i,n=o.length-1,r;n>=0;n--)(r=o[n])&&(s=(e?r(i,t,s):r(s))||s);return e&&s&&Xt(i,t,s),s};var Z=globalThis,J=Z.ShadowRoot&&(Z.ShadyCSS===void 0||Z.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,pt=Symbol(),wt=new WeakMap,F=class{constructor(i,t,e){if(this._$cssResult$=!0,e!==pt)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=i,this.t=t}get styleSheet(){let i=this.o,t=this.t;if(J&&i===void 0){let e=t!==void 0&&t.length===1;e&&(i=wt.get(t)),i===void 0&&((this.o=i=new CSSStyleSheet).replaceSync(this.cssText),e&&wt.set(t,i))}return i}toString(){return this.cssText}},_t=o=>new F(typeof o=="string"?o:o+"",void 0,pt),q=(o,...i)=>{let t=o.length===1?o[0]:i.reduce((e,s,n)=>e+(r=>{if(r._$cssResult$===!0)return r.cssText;if(typeof r=="number")return r;throw Error("Value passed to 'css' function must be a 'css' function result: "+r+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(s)+o[n+1],o[0]);return new F(t,o,pt)},kt=(o,i)=>{if(J)o.adoptedStyleSheets=i.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of i){let e=document.createElement("style"),s=Z.litNonce;s!==void 0&&e.setAttribute("nonce",s),e.textContent=t.cssText,o.appendChild(e)}},ut=J?o=>o:o=>o instanceof CSSStyleSheet?(i=>{let t="";for(let e of i.cssRules)t+=e.cssText;return _t(t)})(o):o;var{is:Jt,defineProperty:Qt,getOwnPropertyDescriptor:te,getOwnPropertyNames:ee,getOwnPropertySymbols:ie,getPrototypeOf:se}=Object,Q=globalThis,At=Q.trustedTypes,ne=At?At.emptyScript:"",oe=Q.reactiveElementPolyfillSupport,V=(o,i)=>o,W={toAttribute(o,i){switch(i){case Boolean:o=o?ne:null;break;case Object:case Array:o=o==null?o:JSON.stringify(o)}return o},fromAttribute(o,i){let t=o;switch(i){case Boolean:t=o!==null;break;case Number:t=o===null?null:Number(o);break;case Object:case Array:try{t=JSON.parse(o)}catch{t=null}}return t}},tt=(o,i)=>!Jt(o,i),St={attribute:!0,type:String,converter:W,reflect:!1,useDefault:!1,hasChanged:tt};Symbol.metadata??=Symbol("metadata"),Q.litPropertyMetadata??=new WeakMap;var E=class extends HTMLElement{static addInitializer(i){this._$Ei(),(this.l??=[]).push(i)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(i,t=St){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(i)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(i,t),!t.noAccessor){let e=Symbol(),s=this.getPropertyDescriptor(i,e,t);s!==void 0&&Qt(this.prototype,i,s)}}static getPropertyDescriptor(i,t,e){let{get:s,set:n}=te(this.prototype,i)??{get(){return this[t]},set(r){this[t]=r}};return{get:s,set(r){let l=s?.call(this);n?.call(this,r),this.requestUpdate(i,l,e)},configurable:!0,enumerable:!0}}static getPropertyOptions(i){return this.elementProperties.get(i)??St}static _$Ei(){if(this.hasOwnProperty(V("elementProperties")))return;let i=se(this);i.finalize(),i.l!==void 0&&(this.l=[...i.l]),this.elementProperties=new Map(i.elementProperties)}static finalize(){if(this.hasOwnProperty(V("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(V("properties"))){let t=this.properties,e=[...ee(t),...ie(t)];for(let s of e)this.createProperty(s,t[s])}let i=this[Symbol.metadata];if(i!==null){let t=litPropertyMetadata.get(i);if(t!==void 0)for(let[e,s]of t)this.elementProperties.set(e,s)}this._$Eh=new Map;for(let[t,e]of this.elementProperties){let s=this._$Eu(t,e);s!==void 0&&this._$Eh.set(s,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(i){let t=[];if(Array.isArray(i)){let e=new Set(i.flat(1/0).reverse());for(let s of e)t.unshift(ut(s))}else i!==void 0&&t.push(ut(i));return t}static _$Eu(i,t){let e=t.attribute;return e===!1?void 0:typeof e=="string"?e:typeof i=="string"?i.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(i=>this.enableUpdating=i),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(i=>i(this))}addController(i){(this._$EO??=new Set).add(i),this.renderRoot!==void 0&&this.isConnected&&i.hostConnected?.()}removeController(i){this._$EO?.delete(i)}_$E_(){let i=new Map,t=this.constructor.elementProperties;for(let e of t.keys())this.hasOwnProperty(e)&&(i.set(e,this[e]),delete this[e]);i.size>0&&(this._$Ep=i)}createRenderRoot(){let i=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return kt(i,this.constructor.elementStyles),i}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(i=>i.hostConnected?.())}enableUpdating(i){}disconnectedCallback(){this._$EO?.forEach(i=>i.hostDisconnected?.())}attributeChangedCallback(i,t,e){this._$AK(i,e)}_$ET(i,t){let e=this.constructor.elementProperties.get(i),s=this.constructor._$Eu(i,e);if(s!==void 0&&e.reflect===!0){let n=(e.converter?.toAttribute!==void 0?e.converter:W).toAttribute(t,e.type);this._$Em=i,n==null?this.removeAttribute(s):this.setAttribute(s,n),this._$Em=null}}_$AK(i,t){let e=this.constructor,s=e._$Eh.get(i);if(s!==void 0&&this._$Em!==s){let n=e.getPropertyOptions(s),r=typeof n.converter=="function"?{fromAttribute:n.converter}:n.converter?.fromAttribute!==void 0?n.converter:W;this._$Em=s;let l=r.fromAttribute(t,n.type);this[s]=l??this._$Ej?.get(s)??l,this._$Em=null}}requestUpdate(i,t,e,s=!1,n){if(i!==void 0){let r=this.constructor;if(s===!1&&(n=this[i]),e??=r.getPropertyOptions(i),!((e.hasChanged??tt)(n,t)||e.useDefault&&e.reflect&&n===this._$Ej?.get(i)&&!this.hasAttribute(r._$Eu(i,e))))return;this.C(i,t,e)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(i,t,{useDefault:e,reflect:s,wrapped:n},r){e&&!(this._$Ej??=new Map).has(i)&&(this._$Ej.set(i,r??t??this[i]),n!==!0||r!==void 0)||(this._$AL.has(i)||(this.hasUpdated||e||(t=void 0),this._$AL.set(i,t)),s===!0&&this._$Em!==i&&(this._$Eq??=new Set).add(i))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let i=this.scheduleUpdate();return i!=null&&await i,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[s,n]of this._$Ep)this[s]=n;this._$Ep=void 0}let e=this.constructor.elementProperties;if(e.size>0)for(let[s,n]of e){let{wrapped:r}=n,l=this[s];r!==!0||this._$AL.has(s)||l===void 0||this.C(s,void 0,n,l)}}let i=!1,t=this._$AL;try{i=this.shouldUpdate(t),i?(this.willUpdate(t),this._$EO?.forEach(e=>e.hostUpdate?.()),this.update(t)):this._$EM()}catch(e){throw i=!1,this._$EM(),e}i&&this._$AE(t)}willUpdate(i){}_$AE(i){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(i)),this.updated(i)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(i){return!0}update(i){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(i){}firstUpdated(i){}};E.elementStyles=[],E.shadowRootOptions={mode:"open"},E[V("elementProperties")]=new Map,E[V("finalized")]=new Map,oe?.({ReactiveElement:E}),(Q.reactiveElementVersions??=[]).push("2.1.2");var ft=globalThis,Et=o=>o,et=ft.trustedTypes,Ct=et?et.createPolicy("lit-html",{createHTML:o=>o}):void 0,gt="$lit$",C=`lit$${Math.random().toFixed(9).slice(2)}$`,bt="?"+C,re=`<${bt}>`,H=document,G=()=>H.createComment(""),Y=o=>o===null||typeof o!="object"&&typeof o!="function",vt=Array.isArray,It=o=>vt(o)||typeof o?.[Symbol.iterator]=="function",mt=`[ 	
\f\r]`,K=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Tt=/-->/g,Mt=/>/g,N=RegExp(`>|${mt}(?:([^\\s"'>=/]+)(${mt}*=${mt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Pt=/'/g,Rt=/"/g,Ht=/^(?:script|style|textarea|title)$/i,yt=o=>(i,...t)=>({_$litType$:o,strings:i,values:t}),d=yt(1),A=yt(2),Se=yt(3),U=Symbol.for("lit-noChange"),c=Symbol.for("lit-nothing"),Nt=new WeakMap,I=H.createTreeWalker(H,129);function Ut(o,i){if(!vt(o)||!o.hasOwnProperty("raw"))throw Error("invalid template strings array");return Ct!==void 0?Ct.createHTML(i):i}var Ot=(o,i)=>{let t=o.length-1,e=[],s,n=i===2?"<svg>":i===3?"<math>":"",r=K;for(let l=0;l<t;l++){let a=o[l],p,h,u=-1,$=0;for(;$<a.length&&(r.lastIndex=$,h=r.exec(a),h!==null);)$=r.lastIndex,r===K?h[1]==="!--"?r=Tt:h[1]!==void 0?r=Mt:h[2]!==void 0?(Ht.test(h[2])&&(s=RegExp("</"+h[2],"g")),r=N):h[3]!==void 0&&(r=N):r===N?h[0]===">"?(r=s??K,u=-1):h[1]===void 0?u=-2:(u=r.lastIndex-h[2].length,p=h[1],r=h[3]===void 0?N:h[3]==='"'?Rt:Pt):r===Rt||r===Pt?r=N:r===Tt||r===Mt?r=K:(r=N,s=void 0);let v=r===N&&o[l+1].startsWith("/>")?" ":"";n+=r===K?a+re:u>=0?(e.push(p),a.slice(0,u)+gt+a.slice(u)+C+v):a+C+(u===-2?l:v)}return[Ut(o,n+(o[t]||"<?>")+(i===2?"</svg>":i===3?"</math>":"")),e]},X=class o{constructor({strings:i,_$litType$:t},e){let s;this.parts=[];let n=0,r=0,l=i.length-1,a=this.parts,[p,h]=Ot(i,t);if(this.el=o.createElement(p,e),I.currentNode=this.el.content,t===2||t===3){let u=this.el.content.firstChild;u.replaceWith(...u.childNodes)}for(;(s=I.nextNode())!==null&&a.length<l;){if(s.nodeType===1){if(s.hasAttributes())for(let u of s.getAttributeNames())if(u.endsWith(gt)){let $=h[r++],v=s.getAttribute(u).split(C),x=/([.?@])?(.*)/.exec($);a.push({type:1,index:n,name:x[2],strings:v,ctor:x[1]==="."?st:x[1]==="?"?nt:x[1]==="@"?ot:z}),s.removeAttribute(u)}else u.startsWith(C)&&(a.push({type:6,index:n}),s.removeAttribute(u));if(Ht.test(s.tagName)){let u=s.textContent.split(C),$=u.length-1;if($>0){s.textContent=et?et.emptyScript:"";for(let v=0;v<$;v++)s.append(u[v],G()),I.nextNode(),a.push({type:2,index:++n});s.append(u[$],G())}}}else if(s.nodeType===8)if(s.data===bt)a.push({type:2,index:n});else{let u=-1;for(;(u=s.data.indexOf(C,u+1))!==-1;)a.push({type:7,index:n}),u+=C.length-1}n++}}static createElement(i,t){let e=H.createElement("template");return e.innerHTML=i,e}};function O(o,i,t=o,e){if(i===U)return i;let s=e!==void 0?t._$Co?.[e]:t._$Cl,n=Y(i)?void 0:i._$litDirective$;return s?.constructor!==n&&(s?._$AO?.(!1),n===void 0?s=void 0:(s=new n(o),s._$AT(o,t,e)),e!==void 0?(t._$Co??=[])[e]=s:t._$Cl=s),s!==void 0&&(i=O(o,s._$AS(o,i.values),s,e)),i}var it=class{constructor(i,t){this._$AV=[],this._$AN=void 0,this._$AD=i,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(i){let{el:{content:t},parts:e}=this._$AD,s=(i?.creationScope??H).importNode(t,!0);I.currentNode=s;let n=I.nextNode(),r=0,l=0,a=e[0];for(;a!==void 0;){if(r===a.index){let p;a.type===2?p=new D(n,n.nextSibling,this,i):a.type===1?p=new a.ctor(n,a.name,a.strings,this,i):a.type===6&&(p=new rt(n,this,i)),this._$AV.push(p),a=e[++l]}r!==a?.index&&(n=I.nextNode(),r++)}return I.currentNode=H,s}p(i){let t=0;for(let e of this._$AV)e!==void 0&&(e.strings!==void 0?(e._$AI(i,e,t),t+=e.strings.length-2):e._$AI(i[t])),t++}},D=class o{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(i,t,e,s){this.type=2,this._$AH=c,this._$AN=void 0,this._$AA=i,this._$AB=t,this._$AM=e,this.options=s,this._$Cv=s?.isConnected??!0}get parentNode(){let i=this._$AA.parentNode,t=this._$AM;return t!==void 0&&i?.nodeType===11&&(i=t.parentNode),i}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(i,t=this){i=O(this,i,t),Y(i)?i===c||i==null||i===""?(this._$AH!==c&&this._$AR(),this._$AH=c):i!==this._$AH&&i!==U&&this._(i):i._$litType$!==void 0?this.$(i):i.nodeType!==void 0?this.T(i):It(i)?this.k(i):this._(i)}O(i){return this._$AA.parentNode.insertBefore(i,this._$AB)}T(i){this._$AH!==i&&(this._$AR(),this._$AH=this.O(i))}_(i){this._$AH!==c&&Y(this._$AH)?this._$AA.nextSibling.data=i:this.T(H.createTextNode(i)),this._$AH=i}$(i){let{values:t,_$litType$:e}=i,s=typeof e=="number"?this._$AC(i):(e.el===void 0&&(e.el=X.createElement(Ut(e.h,e.h[0]),this.options)),e);if(this._$AH?._$AD===s)this._$AH.p(t);else{let n=new it(s,this),r=n.u(this.options);n.p(t),this.T(r),this._$AH=n}}_$AC(i){let t=Nt.get(i.strings);return t===void 0&&Nt.set(i.strings,t=new X(i)),t}k(i){vt(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,e,s=0;for(let n of i)s===t.length?t.push(e=new o(this.O(G()),this.O(G()),this,this.options)):e=t[s],e._$AI(n),s++;s<t.length&&(this._$AR(e&&e._$AB.nextSibling,s),t.length=s)}_$AR(i=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);i!==this._$AB;){let e=Et(i).nextSibling;Et(i).remove(),i=e}}setConnected(i){this._$AM===void 0&&(this._$Cv=i,this._$AP?.(i))}},z=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(i,t,e,s,n){this.type=1,this._$AH=c,this._$AN=void 0,this.element=i,this.name=t,this._$AM=s,this.options=n,e.length>2||e[0]!==""||e[1]!==""?(this._$AH=Array(e.length-1).fill(new String),this.strings=e):this._$AH=c}_$AI(i,t=this,e,s){let n=this.strings,r=!1;if(n===void 0)i=O(this,i,t,0),r=!Y(i)||i!==this._$AH&&i!==U,r&&(this._$AH=i);else{let l=i,a,p;for(i=n[0],a=0;a<n.length-1;a++)p=O(this,l[e+a],t,a),p===U&&(p=this._$AH[a]),r||=!Y(p)||p!==this._$AH[a],p===c?i=c:i!==c&&(i+=(p??"")+n[a+1]),this._$AH[a]=p}r&&!s&&this.j(i)}j(i){i===c?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,i??"")}},st=class extends z{constructor(){super(...arguments),this.type=3}j(i){this.element[this.name]=i===c?void 0:i}},nt=class extends z{constructor(){super(...arguments),this.type=4}j(i){this.element.toggleAttribute(this.name,!!i&&i!==c)}},ot=class extends z{constructor(i,t,e,s,n){super(i,t,e,s,n),this.type=5}_$AI(i,t=this){if((i=O(this,i,t,0)??c)===U)return;let e=this._$AH,s=i===c&&e!==c||i.capture!==e.capture||i.once!==e.once||i.passive!==e.passive,n=i!==c&&(e===c||s);s&&this.element.removeEventListener(this.name,this,e),n&&this.element.addEventListener(this.name,this,i),this._$AH=i}handleEvent(i){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,i):this._$AH.handleEvent(i)}},rt=class{constructor(i,t,e){this.element=i,this.type=6,this._$AN=void 0,this._$AM=t,this.options=e}get _$AU(){return this._$AM._$AU}_$AI(i){O(this,i)}},zt={M:gt,P:C,A:bt,C:1,L:Ot,R:it,D:It,V:O,I:D,H:z,N:nt,U:ot,B:st,F:rt},ae=ft.litHtmlPolyfillSupport;ae?.(X,D),(ft.litHtmlVersions??=[]).push("3.3.3");var Dt=(o,i,t)=>{let e=t?.renderBefore??i,s=e._$litPart$;if(s===void 0){let n=t?.renderBefore??null;e._$litPart$=s=new D(i.insertBefore(G(),n),n,void 0,t??{})}return s._$AI(o),s};var $t=globalThis,S=class extends E{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let i=super.createRenderRoot();return this.renderOptions.renderBefore??=i.firstChild,i}update(i){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(i),this._$Do=Dt(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return U}};S._$litElement$=!0,S.finalized=!0,$t.litElementHydrateSupport?.({LitElement:S});var le=$t.litElementPolyfillSupport;le?.({LitElement:S});($t.litElementVersions??=[]).push("4.2.2");var de={attribute:!0,type:String,converter:W,reflect:!1,hasChanged:tt},ce=(o=de,i,t)=>{let{kind:e,metadata:s}=t,n=globalThis.litPropertyMetadata.get(s);if(n===void 0&&globalThis.litPropertyMetadata.set(s,n=new Map),e==="setter"&&((o=Object.create(o)).wrapped=!0),n.set(t.name,o),e==="accessor"){let{name:r}=t;return{set(l){let a=i.get.call(this);i.set.call(this,l),this.requestUpdate(r,a,o,!0,l)},init(l){return l!==void 0&&this.C(r,void 0,o,l),l}}}if(e==="setter"){let{name:r}=t;return function(l){let a=this[r];i.call(this,l),this.requestUpdate(r,a,o,!0,l)}}throw Error("Unsupported decorator location: "+e)};function _(o){return(i,t)=>typeof t=="object"?ce(o,i,t):((e,s,n)=>{let r=s.hasOwnProperty(n);return s.constructor.createProperty(n,e),r?Object.getOwnPropertyDescriptor(s,n):void 0})(o,i,t)}function g(o){return _({...o,state:!0,attribute:!1})}var lt=class{constructor(i){this.hass=i}send(i,t={}){return this.hass().connection.sendMessagePromise({type:`lightstage/${i}`,...t})}home(){return this.send("home")}run(i,t={}){return this.send("run",{operation:i,data:t})}status(){return this.run("status")}preview(i){return this.send("preview",{scene:i})}async sceneText(i){return(await this.send("scene_text",{scene_id:i})).text}subscribe(i){return this.hass().connection.subscribeMessage(t=>i(t.changed),{type:"lightstage/subscribe"})}};function P(o){let i=o;return i&&typeof i.message=="string"?i.message:String(o)}var Lt=o=>(...i)=>({_$litDirective$:o,values:i}),dt=class{constructor(i){}get _$AU(){return this._$AM._$AU}_$AT(i,t,e){this._$Ct=i,this._$AM=t,this._$Ci=e}_$AS(i,t){return this.update(i,t)}update(i,t){return this.render(...t)}};var{I:fi}=zt;var he={},jt=(o,i=he)=>o._$AH=i;var Bt=Lt(class extends dt{constructor(){super(...arguments),this.key=c}render(o,i){return this.key=o,i}update(o,[i,t]){return i!==this.key&&(jt(o),this.key=i),t}});function Ft(o,i){let t=[],e=[],s=l=>{l&&l.length>=2&&(t.push(l[0]),e.push(l[1]))};for(let l of o?.rooms??[])(l.outline??[]).forEach(s);for(let l of o?.anchors??[])s(l.at);for(let l of o?.fixtures??[])(l.path??[]).forEach(s);for(let l of i)s(l.at);if(!t.length)return{x:-2,y:-2,w:4,h:4};let n=Math.min(...t)-.7,r=Math.min(...e)-.7;return{x:n,y:r,w:Math.max(...t)+.7-n,h:Math.max(...e)+.7-r}}function ct(o,i,t,e){let s=Math.max(e.w,e.h)*4,n=Math.min(Math.max(o.w/t,1),s),r=n/o.w;return{x:i.x-(i.x-o.x)*r,y:i.y-(i.y-o.y)*r,w:n,h:o.h*r}}function qt(o,i,t){return{...o,x:o.x-i,y:o.y-t}}function L(o,i,t,e){let s=Math.max(o.w/i.width,o.h/i.height),n=(i.width*s-o.w)/2,r=(i.height*s-o.h)/2;return{x:o.x-n+(t-i.left)*s,y:o.y-r+(e-i.top)*s,metresPerPixel:s}}function Vt(o){let i=`${o.fixture}/`;if(!o.label.startsWith(i))return null;let t=o.label.slice(i.length);return t.length<=3?t:null}function pe(o){return"#"+o.slice(0,3).map(i=>Math.round(Math.min(255,Math.max(0,i))).toString(16).padStart(2,"0")).join("")}function Wt(o,i){if(!o.entity)return{fill:null,glow:0,text:"no bulb yet"};if(!i)return{fill:null,glow:0,text:"not in Home Assistant",faded:!0};if(i.state==="unavailable"||i.state==="unknown")return{fill:null,glow:0,text:"not answering",faded:!0};if(i.state!=="on")return{fill:null,glow:0,text:"off"};let t=typeof i.attributes.brightness=="number"?i.attributes.brightness:255,e=Array.isArray(i.attributes.rgb_color)?i.attributes.rgb_color:[255,214,140],s=Math.max(1,Math.round(t/255*100));return{fill:pe(e),glow:.25+.75*(t/255),text:`on, ${s}%`}}function Kt(o){let i=parseInt(o.slice(1),16),t=i>>16&255,e=i>>8&255,s=i&255;return .299*t+.587*e+.114*s>140?"#111111":"#ffffff"}function Gt(o){let i=o.length||1;return{x:o.reduce((t,e)=>t+e[0],0)/i,y:o.reduce((t,e)=>t+e[1],0)/i}}function T(o){return Math.round(o*100)/100}function j(o,i,t){return[T(o[0]+i),T(o[1]+t),...o.slice(2)]}function ue(o,i,t){let e=!1;for(let s=0,n=t.length-1;s<t.length;n=s++){let[r,l]=t[s],[a,p]=t[n];l>i!=p>i&&o<(a-r)*(i-l)/(p-l)+r&&(e=!e)}return e}function ht(o,i,t){return(o?.rooms??[]).find(e=>e.outline&&ue(i,t,e.outline))?.id}function xt(o){return o.normalize("NFKD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"")}var y=100,Yt=.11,me=.17,w=class extends S{constructor(){super(...arguments);this.spots=[];this.looks=new Map;this.selected=null;this.selectedAnchor=null;this.editable=!1;this.pointers=new Map;this.moved=0;this.down=null;this.size={width:600,height:400};this.u=1;this.r=Yt*y;this.onDown=t=>{if(t.currentTarget.setPointerCapture(t.pointerId),this.pointers.size===0){this.moved=0,this.down=null;for(let e of t.composedPath()){if(!(e instanceof Element))continue;let s=["light","anchor","fixture"].find(n=>e.hasAttribute(`data-${n}`));if(s){this.down={kind:s,id:e.getAttribute(`data-${s}`)};break}}}this.pointers.set(t.pointerId,{x:t.clientX,y:t.clientY})};this.onMove=t=>{let e=this.pointers.get(t.pointerId);if(!e)return;let s=this.view??this.bounds,n=this.box(),r={x:t.clientX,y:t.clientY},l=L(s,n,0,0).metresPerPixel;if(this.pointers.size===1){let a=r.x-e.x,p=r.y-e.y;if(this.moved+=Math.abs(a)+Math.abs(p),!(this.moved<=6))if(this.editable&&this.down){let h=this.drag??{...this.down,dx:0,dy:0};this.drag={...h,dx:h.dx+a*l,dy:h.dy+p*l}}else this.view=qt(s,a*l,p*l)}else if(this.pointers.size===2){let a=[...this.pointers.entries()].find(([u])=>u!==t.pointerId)[1],p=Math.hypot(e.x-a.x,e.y-a.y),h=Math.hypot(r.x-a.x,r.y-a.y);if(this.moved+=10,p>0&&h>0){let u=L(s,n,(r.x+a.x)/2,(r.y+a.y)/2);this.view=ct(s,u,h/p,this.bounds)}}this.pointers.set(t.pointerId,r)};this.onUp=t=>{if(!this.pointers.delete(t.pointerId)||this.pointers.size>0)return;if(this.drag){t.type==="pointerup"?this.dispatchEvent(new CustomEvent("item-moved",{detail:{...this.drag}})):this.drag=void 0;return}if(this.moved>6||t.type!=="pointerup")return;if(this.down?.kind==="anchor"){this.dispatchEvent(new CustomEvent("anchor-selected",{detail:{id:this.down.id}}));return}let e=this.view??this.bounds,s=L(e,this.box(),t.clientX,t.clientY);this.dispatchEvent(new CustomEvent("spot-selected",{detail:{label:this.down?.kind==="light"?this.down.id:null,x:s.x,y:s.y}}))};this.onWheel=t=>{t.preventDefault();let e=this.view??this.bounds,s=L(e,this.box(),t.clientX,t.clientY);this.view=ct(e,s,Math.exp(-t.deltaY*.0015),this.bounds)};this.onKey=(t,e)=>{(t.key==="Enter"||t.key===" ")&&(t.preventDefault(),this.dispatchEvent(new CustomEvent("spot-selected",{detail:{label:e}})))}}connectedCallback(){super.connectedCallback(),this.observer=new ResizeObserver(t=>{let{width:e,height:s}=t[0].contentRect;e&&s&&(this.size={width:e,height:s})}),this.observer.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.observer?.disconnect()}get bounds(){return Ft(this.floor,this.spots)}fit(){this.view=void 0}zoom(t){let e=this.view??this.bounds;this.view=ct(e,{x:e.x+e.w/2,y:e.y+e.h/2},t,this.bounds)}settle(){this.drag=void 0}willUpdate(t){(t.has("spots")||t.has("floor"))&&(this.drag=void 0),this.floor?.id!==this.shownFloor&&(this.shownFloor=this.floor?.id,this.view=void 0)}box(){return this.renderRoot.querySelector("svg").getBoundingClientRect()}render(){let t=this.view??this.bounds,e=this.floor,s={left:0,top:0,...this.size};return this.u=L(t,s,0,0).metresPerPixel*y,this.r=Math.min(Math.max(Yt*y,8*this.u),me*y),d`
      <svg
        class=${this.editable?"editable":""}
        style="--u:${this.u}"
        viewBox="${t.x*y} ${t.y*y} ${t.w*y} ${t.h*y}"
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label="Plan of floor ${e?.name??e?.id??""}"
        @pointerdown=${this.onDown}
        @pointermove=${this.onMove}
        @pointerup=${this.onUp}
        @pointercancel=${this.onUp}
        @wheel=${this.onWheel}
      >
        ${(e?.rooms??[]).map(n=>this.room(n))}
        ${(e?.fixtures??[]).map(n=>this.strip(n))}
        ${(e?.anchors??[]).map(n=>this.anchor(n))}
        ${this.spots.map(n=>this.halo(n))}
        ${this.spots.map(n=>this.spot(n))}
        ${this.fixtureNames()}
      </svg>
      <div class="zoom">
        <button @click=${()=>this.zoom(1.5)} aria-label="Zoom in" title="Zoom in">+</button>
        <button @click=${()=>this.zoom(1/1.5)} aria-label="Zoom out" title="Zoom out">
          −
        </button>
        <button @click=${()=>this.fit()} aria-label="Show the whole floor" title="Whole floor">
          ⤢
        </button>
      </div>
    `}place(t){let e=this.drag,s=e&&(e.kind==="light"&&e.id===t.label||e.kind==="fixture"&&e.id===t.fixture);return{x:(t.at[0]+(s?e.dx:0))*y,y:(t.at[1]+(s?e.dy:0))*y}}anchor(t){let e=this.u,s=this.drag?.kind==="anchor"&&this.drag.id===t.id,n=(t.at[0]+(s?this.drag.dx:0))*y,r=(t.at[1]+(s?this.drag.dy:0))*y;return A`
      <g class="anchorgroup ${this.selectedAnchor===t.id?"selected":""}"
        data-anchor=${t.id}>
        <circle class="hit" cx=${n} cy=${r} r=${14*e} />
        <path class="anchor" d="M${n-6*e},${r}h${12*e}M${n},${r-6*e}v${12*e}" />
        <text class="anchorname" x=${n+9*e} y=${r+4*e}>${t.name??t.id}</text>
      </g>`}strip(t){if(t.shape!=="path"||!t.path)return c;let e=this.drag&&(this.drag.kind==="fixture"&&this.drag.id===t.id||this.drag.kind==="light"&&this.drag.id===t.id),s=e?this.drag.dx:0,n=e?this.drag.dy:0;return A`<polyline class="strip"
      points=${t.path.map(r=>`${(r[0]+s)*y},${(r[1]+n)*y}`).join(" ")} />`}room(t){if(!t.outline?.length)return c;let e=Gt(t.outline),s=Math.min(...t.outline.map(n=>n[1]));return A`
      <polygon class="room"
        points=${t.outline.map(n=>`${n[0]*y},${n[1]*y}`).join(" ")} />
      <text class="roomname" x=${e.x*y} y=${s*y+18*this.u}>
        ${t.name??t.id}
      </text>`}halo(t){let e=this.looks.get(t.label);if(!e?.fill||e.glow<=0)return c;let s=this.place(t);return A`<circle class="halo" cx=${s.x} cy=${s.y}
      r=${this.r*(1.7+1.1*e.glow)} fill=${e.fill} />`}spot(t){let e=this.looks.get(t.label),{x:s,y:n}=this.place(t),r=Vt(t),l=["spot",t.entity?"":"waiting",t.estimated?"estimated":"",e?.fill?"lit":"",e?.faded?"faded":"",this.selected===t.label?"selected":""].join(" ");return A`
      <g class=${l} data-light=${t.label} tabindex="0" role="button"
        aria-label="${t.label}: ${e?.text??""}"
        @keydown=${a=>this.onKey(a,t.label)}>
        <circle class="hit" cx=${s} cy=${n}
          r=${Math.max(this.r,Math.min(18*this.u,.175*y))} />
        ${this.selected===t.label?A`<circle class="ring" cx=${s} cy=${n} r=${this.r+4*this.u} />`:c}
        <circle class="bulb" cx=${s} cy=${n} r=${this.r}
          style=${e?.fill?`fill:${e.fill}`:""} />
        ${r?A`<text class="number" x=${s} y=${n+this.r*.4}
                style="font-size:${this.r*1.15}px;${e?.fill?`fill:${Kt(e.fill)}`:""}">${r}</text>`:t.label!==t.fixture?A`<text class="label" x=${s} y=${n+this.r+13*this.u}>${t.label}</text>`:c}
      </g>`}fixtureNames(){let t=new Map;for(let e of this.spots)t.set(e.fixture,[...t.get(e.fixture)??[],e]);return[...t.entries()].map(([e,s])=>{let n=s.map(p=>this.place(p)),r=n.reduce((p,h)=>p+h.x,0)/n.length,l=Math.max(...n.map(p=>p.y))+this.r+13*this.u,a=(e.length*6.4+12)*this.u;return A`<g class="fixturename" data-fixture=${e}>
        <rect class="hit" x=${r-a/2} y=${l-13*this.u} width=${a}
          height=${19*this.u} rx=${4*this.u} />
        <text class="label" x=${r} y=${l}>${e}</text>
      </g>`})}};w.styles=q`
    :host {
      display: block;
      position: relative;
      min-height: 240px;
      background: var(--ls-plan-background, var(--secondary-background-color, #f3f3f0));
      border-radius: 12px;
      overflow: hidden;
    }
    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      cursor: grab;
      font-family: inherit;
    }
    .room {
      fill: var(--card-background-color, #fff);
      stroke: var(--primary-text-color, #222);
      stroke-opacity: 0.55;
      stroke-width: 2;
      vector-effect: non-scaling-stroke;
      stroke-linejoin: round;
    }
    .roomname {
      font-size: calc(var(--u) * 13px);
      fill: var(--secondary-text-color, #777);
      text-anchor: middle;
    }
    .anchor {
      stroke: var(--secondary-text-color, #888);
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
    }
    .anchorname {
      font-size: calc(var(--u) * 11px);
      font-style: italic;
      fill: var(--secondary-text-color, #888);
    }
    .strip {
      fill: none;
      stroke: var(--secondary-text-color, #999);
      stroke-opacity: 0.6;
      stroke-width: 6;
      vector-effect: non-scaling-stroke;
      stroke-linecap: round;
    }
    .halo {
      opacity: 0.3;
      pointer-events: none;
    }
    .spot {
      cursor: pointer;
      outline: none;
    }
    .hit {
      fill: transparent;
    }
    .bulb {
      fill: var(--card-background-color, #fff);
      stroke: var(--primary-text-color, #222);
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
    }
    .spot:not(.lit) .bulb {
      fill: var(--secondary-background-color, #e6e6e2);
    }
    .waiting .bulb {
      fill: none;
      stroke: var(--warning-color, #e08a00);
      stroke-width: 2;
    }
    .estimated .bulb {
      stroke-dasharray: 3 2.5;
    }
    .faded {
      opacity: 0.4;
    }
    .ring {
      fill: none;
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 3;
      vector-effect: non-scaling-stroke;
    }
    .spot:focus-visible .bulb {
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 3;
    }
    .number {
      font-weight: 600;
      text-anchor: middle;
      fill: var(--primary-text-color, #111);
      pointer-events: none;
    }
    .label {
      font-size: calc(var(--u) * 11px);
      text-anchor: middle;
      fill: var(--primary-text-color, #111);
      pointer-events: none;
    }
    .fixturename .hit {
      pointer-events: none;
    }
    .editable .spot,
    .editable .anchorgroup,
    .editable .fixturename {
      cursor: move;
    }
    .editable .fixturename .hit {
      pointer-events: all;
      fill: var(--primary-color, #03a9f4);
      fill-opacity: 0.14;
    }
    .anchorgroup.selected .anchor {
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 3;
    }
    .zoom {
      position: absolute;
      right: 10px;
      bottom: 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .zoom button {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: 1px solid var(--divider-color, #ccc);
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color, #111);
      font-size: 20px;
      line-height: 1;
      cursor: pointer;
    }
  `,m([_({attribute:!1})],w.prototype,"floor",2),m([_({attribute:!1})],w.prototype,"spots",2),m([_({attribute:!1})],w.prototype,"looks",2),m([_()],w.prototype,"selected",2),m([_()],w.prototype,"selectedAnchor",2),m([_({type:Boolean})],w.prototype,"editable",2),m([g()],w.prototype,"view",2),m([g()],w.prototype,"drag",2),m([g()],w.prototype,"size",2);customElements.get("ls-plan")||customElements.define("ls-plan",w);var fe=["task","general","ambient","accent","decorative"],ge=["ceiling","wall","table","floor","strip"],be=["omni","down","up","aimed"],ve=30,ye=`version: 1
name: New scene
level: 40%
layers:
  - where: all
    colour: warm_white
`,$e=1200,b=class extends S{constructor(){super(...arguments);this.narrow=!1;this.selected=null;this.sceneId=null;this.editing=!1;this.text="";this.step=0;this.running=!1;this.busy=!1;this.editing_layout=!1;this.selectedAnchor=null;this.adding=null;this.naming=null;this.undo=[];this.unplaced=[];this.lastOwnEdit=0;this.api=new lt(()=>this._hass);this.started=!1;this.onVisible=()=>{document.visibilityState==="visible"&&this.started&&this.load()};this.toggleMenu=()=>{this.dispatchEvent(new Event("hass-toggle-menu",{bubbles:!0,composed:!0}))}}set hass(t){let e=this._hass;this._hass=t,this.started||(this.started=!0,this.start()),(!e||this.lightsChanged(e,t))&&this.requestUpdate()}get hass(){return this._hass}lightsChanged(t,e){for(let s of this.home?.spots??[])if(s.entity&&t.states[s.entity]!==e.states[s.entity])return!0;return!1}async start(){await this.load();try{this.unsubscribe=await this.api.subscribe(t=>this.heard(t))}catch(t){this.problem=P(t)}}connectedCallback(){super.connectedCallback(),document.addEventListener("visibilitychange",this.onVisible)}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("visibilitychange",this.onVisible),this.unsubscribe?.(),this.unsubscribe=void 0,this.started=!1,window.clearInterval(this.runTimer)}async load(){try{this.home=await this.api.home(),this.problem=void 0;let t=this.home.layout.floors.map(e=>e.id);(!this.floorId||!t.includes(this.floorId))&&(this.floorId=t[0]),this.selected&&!this.home.spots.some(e=>e.label===this.selected)&&(this.selected=null)}catch(t){this.problem=P(t)}}heard(t){if(t==="player"){this.api.status().then(e=>{this.home&&(this.home={...this.home,status:e})});return}t==="layout"&&performance.now()-this.lastOwnEdit>2e3&&(this.undo=[]),window.clearTimeout(this.reloadTimer),this.reloadTimer=window.setTimeout(async()=>{await this.load(),t==="layout"&&this.editing_layout&&this.loadUnplaced(),this.sceneId&&!this.home?.scenes.some(e=>e.scene_id===this.sceneId)?this.closeScene():this.sceneId!==null&&this.refreshPreview()},60)}say(t,e=!1){this.toast={text:t,bad:e},window.clearTimeout(this.toastTimer),e||(this.toastTimer=window.setTimeout(()=>this.toast=void 0,5e3))}async openScene(t){if(this.sceneId===t&&!this.editing){this.closeScene();return}this.stopRunning(),this.sceneId=t,this.editing=!1,this.step=0,this.preview=void 0,this.previewProblem=void 0;try{this.text=await this.api.sceneText(t)}catch(e){this.say(P(e),!0)}await this.refreshPreview()}newScene(){this.stopRunning(),this.sceneId="",this.editing=!0,this.text=ye,this.step=0,this.refreshPreview()}closeScene(){this.stopRunning(),this.sceneId=null,this.editing=!1,this.preview=void 0,this.previewProblem=void 0}get sceneToSend(){return this.editing||this.sceneId===""?this.text:this.sceneId??""}async refreshPreview(){let t=this.sceneToSend;try{let e=await this.api.preview(t);if(t!==this.sceneToSend)return;this.preview=e,this.previewProblem=void 0,this.step>=e.steps.length&&(this.step=0)}catch(e){if(t!==this.sceneToSend)return;this.preview=void 0,this.previewProblem=P(e),this.stopRunning()}}onType(t){this.text=t.target.value,window.clearTimeout(this.typingTimer),this.typingTimer=window.setTimeout(()=>{this.refreshPreview()},450)}toStep(t){let e=this.preview?.steps.length??0;e&&(this.step=(t%e+e)%e)}toggleRunning(){if(this.running){this.stopRunning();return}this.running=!0,this.runTimer=window.setInterval(()=>this.toStep(this.step+1),$e)}stopRunning(){this.running=!1,window.clearInterval(this.runTimer)}async act(t){this.busy=!0;try{await t()}catch(e){this.say(P(e),!0)}finally{this.busy=!1}}play(){return this.act(async()=>{let e=(await this.api.run("play_scene",{scene:this.sceneToSend})).not_as_asked?.length??0;this.say(e?`Playing, but ${e} light${e===1?" did":"s did"} not answer.`:`Playing ${this.preview?.report.name??"the scene"} on the lights.`,e>0)})}stop(t){return this.act(async()=>{let s=(await this.api.run("stop",{restore:t})).restored?.length??0;this.say(t?`Stopped. ${s} light${s===1?"":"s"} put back as ${s===1?"it was":"they were"}.`:"Stopped. The lights are left as they are.")})}save(){return this.act(async()=>{let t={scene:this.text};this.sceneId&&(t.scene_id=this.sceneId);let e=await this.api.run("save_scene",t);this.sceneId=e.scene_id,this.editing=!1,this.say("Saved. It is now a scene anyone in the home can turn on.")})}deleteScene(){let t=this.sceneId;return!t||!window.confirm(`Delete the scene "${this.preview?.report.name??t}"?`)?Promise.resolve():this.act(async()=>{await this.api.run("delete_scene",{scene_id:t}),this.closeScene(),this.say("Deleted.")})}async cancelEdit(){if(this.sceneId===""){this.closeScene();return}this.editing=!1,this.sceneId&&(this.text=await this.api.sceneText(this.sceneId),await this.refreshPreview())}get plan(){return this.renderRoot.querySelector("ls-plan")}fixture(t){for(let e of this.home?.layout.floors??[]){let s=(e.fixtures??[]).find(n=>n.id===t);if(s)return s}}async loadUnplaced(){try{this.unplaced=(await this.api.run("unplaced_lights")).lights}catch{this.unplaced=[]}}toggleEditing(){this.editing_layout=!this.editing_layout,this.adding=null,this.naming=null,this.selectedAnchor=null,this.editing_layout&&this.loadUnplaced()}async change(t){let e=structuredClone(this.home.layout);this.busy=!0,this.lastOwnEdit=performance.now();try{return await t(),this.undo=[...this.undo.slice(-(ve-1)),e],!0}catch(s){return this.say(P(s),!0),this.plan?.settle(),!1}finally{this.lastOwnEdit=performance.now(),this.busy=!1,await this.load()}}async undoLast(){let t=this.undo[this.undo.length-1];if(t){this.busy=!0,this.lastOwnEdit=performance.now();try{await this.api.run("set_layout",{layout:t}),this.undo=this.undo.slice(0,-1)}catch(e){this.say(P(e),!0)}finally{this.lastOwnEdit=performance.now(),this.busy=!1,await this.load()}}}onMoved(t){let{kind:e,id:s,dx:n,dy:r}=t.detail,l=this.home.layout.floors.find(a=>a.id===this.floorId);this.change(async()=>{if(e==="anchor"){let f=(l?.anchors??[]).find(B=>B.id===s);if(!f)return;let R=j(f.at,n,r),M={anchor:s,at:R},k=ht(l,R[0],R[1]);k&&(M.room=k),await this.api.run("set_anchor",M);return}let a=this.home.spots.find(f=>f.label===s),p=e==="fixture"?s:a?.fixture,h=p?this.fixture(p):void 0;if(!h)return;let u=e==="fixture"||h.shape==="path";if(!u){let f=this.home.spots.filter(k=>k.fixture===h.id),R=(h.lights??[])[f.findIndex(k=>k.label===s)],M=j(R?.at??a.at,n,r);await this.api.run("set_light",{label:s,at:M})}let $={fixture:h.id};u&&h.path&&($.path=h.path.map(f=>j(f,n,r))),u&&h.lights&&($.lights=h.lights.map(f=>f.at?{...f,at:j(f.at,n,r)}:f));let x=(u?$.lights?.map(f=>f.at??[])??$.path??[]:this.home.spots.filter(f=>f.fixture===h.id).map(f=>f.label===s?j(f.at,n,r):f.at)).filter(f=>f.length>=2);if(x.length){let f=x.reduce((k,B)=>k+B[0],0)/x.length,R=x.reduce((k,B)=>k+B[1],0)/x.length,M=ht(l,f,R);M&&M!==h.room&&($.room=M)}Object.keys($).length>1&&await this.api.run("set_fixture",$)})}onPlanTap(t){let{label:e,x:s,y:n}=t.detail;if(this.selectedAnchor=null,this.adding&&e===null){let r=this.adding;this.adding=null,r.kind==="spot"?this.change(async()=>{await this.api.run("set_light",{fixture:r.fixture,at:[T(s),T(n)],estimated:!0})}):this.naming={kind:r.kind,x:T(s),y:T(n)};return}this.selected=e}async addNamed(t){t.preventDefault();let e=this.naming;if(!e)return;let s=String(new FormData(t.target).get("name")??"").trim(),n=xt(s);if(!n){this.say("Give it a name with at least one letter or digit.",!0);return}let r=this.home.layout.floors.find(h=>h.id===this.floorId),l=ht(r,e.x,e.y);if(e.kind==="light"?!!this.fixture(n):this.home.layout.floors.some(h=>(h.anchors??[]).some(u=>u.id===n))){this.say(`There is already ${e.kind==="light"?"a fixture":"an anchor"} called ${n}.`,!0);return}await this.change(async()=>{let h={floor:this.floorId};l&&(h.room=l),s!==n&&(h.name=s),e.kind==="light"?await this.api.run("set_fixture",{...h,fixture:n,lights:[{entity:null,at:[e.x,e.y],estimated:!0}]}):await this.api.run("set_anchor",{...h,anchor:n,at:[e.x,e.y],estimated:!0})})&&(this.naming=null,e.kind==="light"&&(this.selected=n))}async saveSpot(t,e){t.preventDefault();let s=new FormData(t.target),n=v=>String(s.get(v)??"").trim(),r=this.fixture(e.fixture);if(!r)return;let l=r.shape==="path",a=n("entity")||null,p={},h={},u=[];if(l)a!==e.entity&&(h.entity=a);else{a!==e.entity&&(p.entity=a),n("label")&&n("label")!==e.label&&(p.new_label=n("label"));let v=Number(n("height"));n("height")&&Number.isFinite(v)&&T(v)!==e.at[2]&&(p.at=[e.at[0],e.at[1],T(v)]);let x=s.get("estimated")==="on";x!==e.estimated&&(p.estimated=x)}for(let v of["role","mount","beam"])n(v)&&n(v)!==e[v]&&(h[v]=n(v));if(n("switch")!==(r.switch??"")&&(n("switch")?h.switch=xt(n("switch")):u.push("switch")),!Object.keys(p).length&&!Object.keys(h).length&&!u.length){this.say("Nothing was changed.");return}await this.change(async()=>{(Object.keys(h).length||u.length)&&await this.api.run("set_fixture",{fixture:r.id,...h,...u.length?{clear:u}:{}}),Object.keys(p).length&&await this.api.run("set_light",{label:e.label,...p})})&&(typeof p.new_label=="string"&&(this.selected=p.new_label),this.say("Saved."))}removeSpot(t){let e=this.fixture(t.fixture),s=!e?.lights||e.lights.length<=1;window.confirm(`Remove ${t.label} from the layout?`)&&this.change(async()=>{await this.api.run("remove",s?{kind:"fixture",id:t.fixture}:{kind:"light",id:t.label}),this.selected=null})}removeAnchor(t){window.confirm(`Remove the anchor ${t}? Scenes that aim at it will stop working.`)&&this.change(async()=>{await this.api.run("remove",{kind:"anchor",id:t}),this.selectedAnchor=null})}updated(t){t.has("naming")&&this.naming&&this.renderRoot.querySelector('input[name="name"]')?.focus()}get floorSpots(){return(this.home?.spots??[]).filter(t=>t.floor===this.floorId)}get previewing(){return this.sceneId!==null&&!!this.preview?.steps.length}looks(){let t=new Map,e=this.previewing?this.preview.steps[this.step]:void 0;for(let s of this.floorSpots){if(!e){t.set(s.label,Wt(s,s.entity?this._hass?.states[s.entity]:void 0));continue}let n=e[s.label];n?t.set(s.label,{fill:n.on?n.fill:null,glow:n.on?.7:0,text:n.text}):t.set(s.label,{fill:null,glow:0,faded:!0,text:s.entity?"not set by this scene":"no bulb yet"})}return t}render(){if(this.problem&&!this.home)return d`<div class="empty"><h2>Lightstage could not load</h2><p>${this.problem}</p></div>`;if(!this.home)return d`<div class="empty"><p>Loading…</p></div>`;let t=this.home.layout.floors,e=t.find(n=>n.id===this.floorId),s=this.looks();return d`
      <header>
        ${this.narrow?d`<button class="icon" aria-label="Menu" @click=${this.toggleMenu}>☰</button>`:c}
        <h1>Lightstage</h1>
        ${t.length>1?d`<nav aria-label="Floors">
              ${t.map(n=>d`<button
                    class="tab ${n.id===this.floorId?"on":""}"
                    aria-pressed=${n.id===this.floorId}
                    @click=${()=>{this.floorId=n.id,this.selected=null}}
                  >
                    ${n.name??n.id}
                  </button>`)}
            </nav>`:c}
        <span class="grow"></span>
        ${this.statusChip()}
        ${t.length?d`<button
              class="tab ${this.editing_layout?"on":""}"
              aria-pressed=${this.editing_layout}
              @click=${this.toggleEditing}
            >
              ${this.editing_layout?"Done":"Edit layout"}
            </button>`:c}
      </header>
      <main>
        <section class="plan">
          ${t.length?d`<ls-plan
                  .floor=${e}
                  .spots=${this.floorSpots}
                  .looks=${s}
                  .selected=${this.selected}
                  .selectedAnchor=${this.selectedAnchor}
                  .editable=${this.editing_layout&&!this.adding}
                  @spot-selected=${this.onPlanTap}
                  @anchor-selected=${n=>{this.selected=null,this.selectedAnchor=this.editing_layout?n.detail.id:null}}
                  @item-moved=${this.onMoved}
                ></ls-plan>
                ${this.editing_layout?this.editBar():c}
                <div class="mode ${this.previewing||this.adding?"preview":""}">
                  ${this.adding?d`Tap the plan where the
                      ${this.adding.kind==="anchor"?"anchor":"light"} is.`:this.previewing?d`Preview of <b>${this.preview.report.name}</b>${this.preview.steps.length>1?d`, step ${this.step+1} of ${this.preview.steps.length}`:c}.
                        No light is touched.`:d`The lights as they are now.`}
                </div>
                ${this.editing_layout?c:this.spotCard(s)}`:d`<div class="empty">
                <h2>No layout yet</h2>
                <p>
                  Lightstage needs to know where the lights are. An agent can set a home up with
                  you through the Lightstage tools, or you can try the made-up example house by
                  removing Lightstage and adding it again with the example house ticked.
                </p>
                <p>Drawing a layout here is not built yet.</p>
              </div>`}
        </section>
        <aside>${this.editing_layout?this.editCard():c} ${this.scenesCard()}</aside>
      </main>
      ${this.toast?d`<div class="toast ${this.toast.bad?"bad":""}" role="status">
            <span>${this.toast.text}</span>
            <button class="icon" aria-label="Dismiss" @click=${()=>this.toast=void 0}>
              ×
            </button>
          </div>`:c}
    `}statusChip(){let t=this.home.status;return t.playing?d`<span class="status">
      <span class="dot"></span>
      <span class="what"
        >${t.playing}${t.moving?d` · step ${(t.step??0)+1}`:c}</span
      >
      <button ?disabled=${this.busy} @click=${()=>this.stop(!0)} title="Stop and put the lights back as they were">
        Stop
      </button>
      <button class="plain" ?disabled=${this.busy} @click=${()=>this.stop(!1)} title="Stop and leave the lights as the scene set them">
        Keep
      </button>
    </span>`:t.last_stop&&t.last_stop!=="it was stopped"?d`<span class="status quiet" title="Why the last scene stopped"
            >Stopped: ${t.last_stop}</span
          >`:c}spotCard(t){let e=this.home.spots.find(l=>l.label===this.selected);if(!e)return c;let n=(e.entity?this._hass?.states[e.entity]:void 0)?.attributes.friendly_name,r=t.get(e.label);return d`<div class="card spotcard">
      <div class="row">
        <h2>${e.label}</h2>
        <button class="icon" aria-label="Close" @click=${()=>this.selected=null}>×</button>
      </div>
      <dl>
        <dt>${this.previewing?"In this step":"Now"}</dt>
        <dd>${r?.text??""}</dd>
        <dt>Bulb</dt>
        <dd>
          ${e.entity?d`${n??e.entity}<br /><code>${e.entity}</code>`:d`No bulb matched to this spot yet.`}
        </dd>
        <dt>Where</dt>
        <dd>
          ${e.room??"no room"}, at ${e.at[0]}, ${e.at[1]} m, ${e.at[2]} m
          high${e.estimated?d` <em>(estimated, not measured)</em>`:c}
        </dd>
        <dt>Kind</dt>
        <dd>${e.role}, ${e.mount}, beam ${e.beam}</dd>
        ${e.fixture!==e.label?d`<dt>Fixture</dt><dd>${e.fixture}</dd>`:c}
        ${e.switch?d`<dt>Wall switch</dt><dd>${e.switch}: it loses power when that is off</dd>`:c}
      </dl>
    </div>`}editCard(){if(this.naming)return this.namingCard();if(this.selectedAnchor)return this.anchorCard();let t=this.home.spots.find(e=>e.label===this.selected);return t?this.spotForm(t):d`<div class="card editcard">
      <h2>Editing the layout</h2>
      <p class="hint">
        Drag a light or an anchor to move it. Drag a fixture's name to move all of its lights
        together. Tap a light to describe it, choose its bulb or remove it.
      </p>
      <p class="hint">Every change is checked and saved as you make it. Undo takes the last one back.</p>
    </div>`}editBar(){return d`<div class="editbar">
      <button ?disabled=${this.busy} @click=${()=>this.adding={kind:"light"}}>
        Add light
      </button>
      <button ?disabled=${this.busy} @click=${()=>this.adding={kind:"anchor"}}>
        Add anchor
      </button>
      <button ?disabled=${this.busy||!this.undo.length} @click=${this.undoLast}>Undo</button>
      ${this.adding?d`<button class="plain" @click=${()=>this.adding=null}>Cancel</button>`:c}
    </div>`}namingCard(){let t=this.naming;return d`<form class="card editcard" @submit=${this.addNamed}>
      <div class="row">
        <h2>New ${t.kind}</h2>
        <button type="button" class="icon" aria-label="Cancel" @click=${()=>this.naming=null}>
          ×
        </button>
      </div>
      <label>
        What is it called?
        <input
          name="name"
          required
          autocomplete="off"
          placeholder=${t.kind==="light"?"Floor lamp":"Armchair"}
        />
      </label>
      <p class="hint">
        At ${t.x}, ${t.y} m, marked as estimated.
        ${t.kind==="light"?"It has no bulb yet: choose one after adding it.":"Scenes can aim at an anchor: nearest to it, away from it."}
      </p>
      <div class="buttons">
        <button class="primary" ?disabled=${this.busy}>Add</button>
      </div>
    </form>`}anchorCard(){let t=this.selectedAnchor,e=this.home.layout.floors.flatMap(s=>s.anchors??[]).find(s=>s.id===t);return e?d`<div class="card editcard">
      <div class="row">
        <h2>Anchor: ${e.name??e.id}</h2>
        <button class="icon" aria-label="Close" @click=${()=>this.selectedAnchor=null}>×</button>
      </div>
      <p class="hint">
        <code>${e.id}</code>, at ${e.at[0]}, ${e.at[1]} m${e.room?d`, in ${e.room}`:c}. Drag it to move it.
      </p>
      <div class="buttons">
        <button ?disabled=${this.busy} @click=${()=>this.removeAnchor(t)}>Remove</button>
      </div>
    </div>`:c}spotForm(t){let e=this.fixture(t.fixture),s=e?.shape==="path",n=e?.lights?.length??1,r=a=>this._hass?.states[a]?.attributes.friendly_name??a,l=(a,p)=>a.map(h=>d`<option ?selected=${h===p}>${h}</option>`);return Bt(`${t.label}|${this.undo.length}|${t.entity}`,d`<form class="card editcard" @submit=${a=>this.saveSpot(a,t)}>
        <div class="row">
          <h2>${t.label}</h2>
          <button type="button" class="icon" aria-label="Close" @click=${()=>this.selected=null}>
            ×
          </button>
        </div>
        <label>
          Bulb
          <select name="entity">
            <option value="">No bulb yet</option>
            ${t.entity?d`<option value=${t.entity} selected>${r(t.entity)}</option>`:c}
            ${this.unplaced.filter(a=>!a.is_group).map(a=>d`<option value=${a.entity}>
                    ${a.name}${a.area?` (${a.area})`:""}
                  </option>`)}
          </select>
        </label>
        ${s?c:d`<div class="pair">
                <label>
                  Label
                  <input name="label" value=${t.label} autocomplete="off" />
                </label>
                <label>
                  Height, m
                  <input name="height" type="number" step="0.01" min="0" max="20" value=${t.at[2]} />
                </label>
              </div>
              <label class="check">
                <input name="estimated" type="checkbox" ?checked=${t.estimated} />
                Position is estimated, not measured
              </label>`}
        <fieldset>
          <legend>${n>1?`All ${n} lights of ${t.fixture}`:"Kind of light"}</legend>
          <div class="pair">
            <label>Role <select name="role">${l(fe,t.role)}</select></label>
            <label>Mount <select name="mount">${l(ge,t.mount)}</select></label>
            <label>Beam <select name="beam">${l(be,t.beam)}</select></label>
          </div>
          <label>
            Wall switch that cuts its power
            <input name="switch" value=${e?.switch??""} autocomplete="off" placeholder="none" />
          </label>
        </fieldset>
        <div class="buttons">
          <button class="primary" ?disabled=${this.busy}>Save</button>
          ${s?c:d`<button
                type="button"
                ?disabled=${this.busy}
                @click=${()=>this.adding={kind:"spot",fixture:t.fixture}}
              >
                Add a light to ${t.fixture}
              </button>`}
          <button type="button" class="plain" ?disabled=${this.busy} @click=${()=>this.removeSpot(t)}>
            Remove
          </button>
        </div>
      </form>`)}scenesCard(){let t=this.home.scenes;return d`<div class="card">
      <div class="row">
        <h2>Scenes</h2>
        <button ?disabled=${this.sceneId===""} @click=${this.newScene}>New</button>
      </div>
      ${t.length?d`<ul class="scenes">
            ${t.map(e=>d`<li>
                  <button
                    class="scene ${e.scene_id===this.sceneId?"on":""}"
                    aria-pressed=${e.scene_id===this.sceneId}
                    @click=${()=>this.openScene(e.scene_id)}
                  >
                    <span class="name">${e.name}</span>
                    ${e.moves?d`<span class="tag">moves</span>`:c}
                    ${e.description?d`<span class="about">${e.description}</span>`:c}
                  </button>
                </li>`)}
          </ul>`:d`<p class="hint">No scenes saved yet.</p>`}
      ${this.sceneId!==null?this.sceneDetail():c}
    </div>`}sceneDetail(){let t=this.preview?.report,e=this.preview?.steps.length??0,s=Object.entries(t?.cost??{});return d`<div class="detail">
      ${this.previewProblem?d`<p class="bad">${this.previewProblem}</p>`:c}
      ${t?d`
            <p class=${t.ok?"good":"bad"}>
              ${t.ok?d`Ready: ${t.lights} light${t.lights===1?"":"s"}${t.moves?d`, ${t.steps} steps of ${t.step_seconds} s`:c}.`:d`This scene cannot play yet.`}
            </p>
            ${this.list("",t.problems,"bad")}
            ${this.list("",t.notes)}
            ${t.waiting.length?d`<p class="hint">Waiting for a bulb: ${t.waiting.join(", ")}.</p>`:c}
            ${this.list("These lights cannot do what was asked:",t.cannot)}
            ${s.map(([n,r])=>d`<p class="hint ${r.fits?"":"bad"}">
                  ${r.commands} command${r.commands===1?"":"s"} a step${s.length>1?d` on ${n}`:c};
                  the network takes ${r.commands_per_second} a second.
                </p>`)}
          `:c}
      ${e>1?d`<div class="steps">
            <button class="icon" aria-label="Previous step" @click=${()=>this.toStep(this.step-1)}>
              ‹
            </button>
            <input
              type="range"
              min="0"
              max=${e-1}
              .value=${String(this.step)}
              aria-label="Step"
              @input=${n=>this.toStep(Number(n.target.value))}
            />
            <button class="icon" aria-label="Next step" @click=${()=>this.toStep(this.step+1)}>
              ›
            </button>
            <button @click=${this.toggleRunning}>${this.running?"Pause":"Run preview"}</button>
          </div>`:c}
      ${this.editing?d`<textarea
              spellcheck="false"
              aria-label="The scene, as text"
              .value=${this.text}
              @input=${this.onType}
            ></textarea>
            <div class="buttons">
              <button class="primary" ?disabled=${this.busy||!t?.ok} @click=${this.save}>
                Save
              </button>
              <button ?disabled=${this.busy||!t?.ok} @click=${this.play}>Try on the lights</button>
              <button class="plain" @click=${this.cancelEdit}>Cancel</button>
            </div>`:d`<div class="buttons">
            <button class="primary" ?disabled=${this.busy||!t?.ok} @click=${this.play}>
              Play on the lights
            </button>
            <button @click=${()=>this.editing=!0}>Edit as text</button>
            <button class="plain" ?disabled=${this.busy} @click=${this.deleteScene}>Delete</button>
            <button class="plain" @click=${()=>this.closeScene()}>Close</button>
          </div>`}
    </div>`}list(t,e,s=""){return e.length?d`${t?d`<p class="hint">${t}</p>`:c}
      <ul class="lines ${s}">
        ${e.map(n=>d`<li>${n}</li>`)}
      </ul>`:c}};b.styles=q`
    :host {
      display: flex;
      flex-direction: column;
      height: 100vh;
      height: 100dvh;
      box-sizing: border-box;
      background: var(--primary-background-color, #fafafa);
      color: var(--primary-text-color, #212121);
      font-family: var(--ha-font-family-body, system-ui, sans-serif);
      font-size: 14px;
      line-height: 1.45;
    }
    header {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 56px;
      padding: 0 16px;
      background: var(--app-header-background-color, var(--primary-color, #03a9f4));
      color: var(--app-header-text-color, #fff);
      flex-wrap: wrap;
    }
    h1 {
      font-size: 20px;
      font-weight: 400;
      margin: 0;
    }
    h2 {
      font-size: 16px;
      font-weight: 500;
      margin: 0;
    }
    .grow {
      flex: 1;
    }
    nav {
      display: flex;
      gap: 4px;
    }
    button {
      font: inherit;
      color: inherit;
      background: transparent;
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 8px;
      padding: 6px 12px;
      min-height: 36px;
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button.primary {
      background: var(--primary-color, #03a9f4);
      border-color: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
    }
    button.plain {
      border-color: transparent;
      color: var(--secondary-text-color, #666);
    }
    button.icon {
      border: none;
      min-width: 36px;
      padding: 0;
      font-size: 22px;
      line-height: 1;
    }
    header button {
      border-color: transparent;
    }
    .tab.on {
      background: rgba(255, 255, 255, 0.22);
    }
    .status {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 4px 4px 4px 12px;
      border-radius: 20px;
      background: rgba(0, 0, 0, 0.2);
    }
    .status.quiet {
      background: none;
      opacity: 0.85;
      font-size: 13px;
      padding: 0;
    }
    .status button {
      background: rgba(255, 255, 255, 0.92);
      color: #111;
      border-radius: 16px;
      min-height: 30px;
      padding: 2px 12px;
    }
    .status button.plain {
      background: none;
      color: inherit;
    }
    .dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #7dffa0;
      animation: pulse 1.6s ease-in-out infinite;
    }
    @keyframes pulse {
      50% {
        opacity: 0.35;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .dot {
        animation: none;
      }
    }
    main {
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: minmax(0, 1fr) 360px;
      gap: 16px;
      padding: 16px;
    }
    .plan {
      position: relative;
      min-height: 0;
      display: flex;
    }
    ls-plan {
      flex: 1;
    }
    .mode {
      position: absolute;
      left: 10px;
      top: 10px;
      max-width: calc(100% - 20px);
      padding: 4px 10px;
      border-radius: 14px;
      font-size: 13px;
      background: var(--card-background-color, #fff);
      border: 1px solid var(--divider-color, #ccc);
      pointer-events: none;
    }
    .mode.preview {
      border-color: var(--primary-color, #03a9f4);
    }
    aside {
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .card {
      background: var(--card-background-color, #fff);
      border-radius: 12px;
      border: 1px solid var(--divider-color, #e0e0e0);
      padding: 14px 16px;
    }
    .spotcard {
      position: absolute;
      left: 10px;
      bottom: 10px;
      width: min(340px, calc(100% - 76px));
      max-height: 60%;
      overflow-y: auto;
      box-sizing: border-box;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
      font-size: 13px;
    }
    .editcard {
      border-color: var(--primary-color, #03a9f4);
    }
    .editcard h2 {
      margin-bottom: 6px;
    }
    .editcard p {
      margin: 0 0 6px;
    }
    .editbar {
      position: absolute;
      left: 10px;
      top: 46px;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      max-width: calc(100% - 20px);
    }
    .editbar button {
      background: var(--card-background-color, #fff);
    }
    label {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin: 6px 0;
      color: var(--secondary-text-color, #666);
      font-size: 12px;
      flex: 1;
      min-width: 0;
    }
    label.check {
      flex-direction: row;
      align-items: center;
      gap: 8px;
      font-size: 13px;
    }
    input:not([type="range"]):not([type="checkbox"]),
    select {
      font: inherit;
      font-size: 14px;
      color: var(--primary-text-color, #212121);
      background: var(--secondary-background-color, #f5f5f5);
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 6px;
      padding: 6px 8px;
      min-height: 34px;
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
    }
    .pair {
      display: flex;
      gap: 8px;
    }
    fieldset {
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 8px;
      margin: 8px 0 0;
      padding: 4px 10px 8px;
      min-width: 0;
    }
    legend {
      font-size: 12px;
      color: var(--secondary-text-color, #666);
      padding: 0 4px;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 4px 12px;
      margin: 0;
    }
    dt {
      color: var(--secondary-text-color, #666);
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    code {
      font-size: 12px;
      color: var(--secondary-text-color, #666);
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .scenes {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .scene {
      width: 100%;
      text-align: left;
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 2px 8px;
      padding: 8px 12px;
    }
    .scene.on {
      border-color: var(--primary-color, #03a9f4);
      box-shadow: inset 0 0 0 1px var(--primary-color, #03a9f4);
    }
    .name {
      font-weight: 500;
    }
    .tag {
      font-size: 11px;
      padding: 0 6px;
      border-radius: 8px;
      border: 1px solid var(--divider-color, #ccc);
      color: var(--secondary-text-color, #666);
    }
    .about {
      flex-basis: 100%;
      font-size: 13px;
      color: var(--secondary-text-color, #666);
    }
    .detail {
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid var(--divider-color, #e0e0e0);
    }
    .detail p {
      margin: 0 0 6px;
    }
    .hint {
      color: var(--secondary-text-color, #666);
      font-size: 13px;
    }
    .good {
      color: var(--success-color, #2e7d32);
      font-weight: 500;
    }
    .bad {
      color: var(--error-color, #c62828);
    }
    .lines {
      list-style: disc;
      padding-left: 18px;
      margin-bottom: 6px;
      font-size: 13px;
    }
    .steps {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 10px 0;
    }
    .steps input {
      flex: 1;
      min-width: 0;
      accent-color: var(--primary-color, #03a9f4);
    }
    textarea {
      width: 100%;
      min-height: 220px;
      box-sizing: border-box;
      margin-top: 8px;
      padding: 8px;
      border-radius: 8px;
      border: 1px solid var(--divider-color, #ccc);
      background: var(--secondary-background-color, #f5f5f5);
      color: inherit;
      font: 13px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
      resize: vertical;
      tab-size: 2;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 10px;
    }
    .empty {
      margin: auto;
      max-width: 440px;
      padding: 24px;
      text-align: center;
    }
    .toast {
      position: fixed;
      left: 50%;
      bottom: 20px;
      transform: translateX(-50%);
      max-width: min(560px, calc(100vw - 32px));
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 8px 8px 16px;
      border-radius: 10px;
      background: #2b2b2b;
      color: #fff;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
      z-index: 5;
    }
    .toast.bad {
      background: var(--error-color, #c62828);
    }
    :host([narrow]) main {
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      padding: 10px;
      gap: 10px;
    }
    :host([narrow]) .plan {
      flex: none;
      height: 56vh;
    }
    :host([narrow]) aside {
      overflow: visible;
    }
  `,m([_({type:Boolean,reflect:!0})],b.prototype,"narrow",2),m([g()],b.prototype,"home",2),m([g()],b.prototype,"problem",2),m([g()],b.prototype,"floorId",2),m([g()],b.prototype,"selected",2),m([g()],b.prototype,"sceneId",2),m([g()],b.prototype,"editing",2),m([g()],b.prototype,"text",2),m([g()],b.prototype,"preview",2),m([g()],b.prototype,"previewProblem",2),m([g()],b.prototype,"step",2),m([g()],b.prototype,"running",2),m([g()],b.prototype,"busy",2),m([g()],b.prototype,"toast",2),m([g()],b.prototype,"editing_layout",2),m([g()],b.prototype,"selectedAnchor",2),m([g()],b.prototype,"adding",2),m([g()],b.prototype,"naming",2),m([g()],b.prototype,"undo",2),m([g()],b.prototype,"unplaced",2);customElements.get("lightstage-panel")||customElements.define("lightstage-panel",b);export{b as LightstagePanel};
