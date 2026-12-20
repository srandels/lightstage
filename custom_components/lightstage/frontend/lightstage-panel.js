var Nt=Object.defineProperty;var Ht=Object.getOwnPropertyDescriptor;var m=(o,e,t,s)=>{for(var i=s>1?void 0:s?Ht(e,t):e,r=o.length-1,n;r>=0;r--)(n=o[r])&&(i=(s?n(e,t,i):n(i))||i);return s&&i&&Nt(e,t,i),i};var W=globalThis,F=W.ShadowRoot&&(W.ShadyCSS===void 0||W.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,J=Symbol(),ct=new WeakMap,I=class{constructor(e,t,s){if(this._$cssResult$=!0,s!==J)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(F&&e===void 0){let s=t!==void 0&&t.length===1;s&&(e=ct.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),s&&ct.set(t,e))}return e}toString(){return this.cssText}},dt=o=>new I(typeof o=="string"?o:o+"",void 0,J),N=(o,...e)=>{let t=o.length===1?o[0]:e.reduce((s,i,r)=>s+(n=>{if(n._$cssResult$===!0)return n.cssText;if(typeof n=="number")return n;throw Error("Value passed to 'css' function must be a 'css' function result: "+n+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+o[r+1],o[0]);return new I(t,o,J)},pt=(o,e)=>{if(F)o.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let s=document.createElement("style"),i=W.litNonce;i!==void 0&&s.setAttribute("nonce",i),s.textContent=t.cssText,o.appendChild(s)}},Q=F?o=>o:o=>o instanceof CSSStyleSheet?(e=>{let t="";for(let s of e.cssRules)t+=s.cssText;return dt(t)})(o):o;var{is:zt,defineProperty:Ut,getOwnPropertyDescriptor:Ot,getOwnPropertyNames:Lt,getOwnPropertySymbols:Dt,getPrototypeOf:jt}=Object,V=globalThis,ut=V.trustedTypes,qt=ut?ut.emptyScript:"",Bt=V.reactiveElementPolyfillSupport,H=(o,e)=>o,z={toAttribute(o,e){switch(e){case Boolean:o=o?qt:null;break;case Object:case Array:o=o==null?o:JSON.stringify(o)}return o},fromAttribute(o,e){let t=o;switch(e){case Boolean:t=o!==null;break;case Number:t=o===null?null:Number(o);break;case Object:case Array:try{t=JSON.parse(o)}catch{t=null}}return t}},K=(o,e)=>!zt(o,e),mt={attribute:!0,type:String,converter:z,reflect:!1,useDefault:!1,hasChanged:K};Symbol.metadata??=Symbol("metadata"),V.litPropertyMetadata??=new WeakMap;var w=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=mt){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let s=Symbol(),i=this.getPropertyDescriptor(e,s,t);i!==void 0&&Ut(this.prototype,e,i)}}static getPropertyDescriptor(e,t,s){let{get:i,set:r}=Ot(this.prototype,e)??{get(){return this[t]},set(n){this[t]=n}};return{get:i,set(n){let a=i?.call(this);r?.call(this,n),this.requestUpdate(e,a,s)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??mt}static _$Ei(){if(this.hasOwnProperty(H("elementProperties")))return;let e=jt(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(H("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(H("properties"))){let t=this.properties,s=[...Lt(t),...Dt(t)];for(let i of s)this.createProperty(i,t[i])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[s,i]of t)this.elementProperties.set(s,i)}this._$Eh=new Map;for(let[t,s]of this.elementProperties){let i=this._$Eu(t,s);i!==void 0&&this._$Eh.set(i,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let s=new Set(e.flat(1/0).reverse());for(let i of s)t.unshift(Q(i))}else e!==void 0&&t.push(Q(e));return t}static _$Eu(e,t){let s=t.attribute;return s===!1?void 0:typeof s=="string"?s:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let s of t.keys())this.hasOwnProperty(s)&&(e.set(s,this[s]),delete this[s]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return pt(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,s){this._$AK(e,s)}_$ET(e,t){let s=this.constructor.elementProperties.get(e),i=this.constructor._$Eu(e,s);if(i!==void 0&&s.reflect===!0){let r=(s.converter?.toAttribute!==void 0?s.converter:z).toAttribute(t,s.type);this._$Em=e,r==null?this.removeAttribute(i):this.setAttribute(i,r),this._$Em=null}}_$AK(e,t){let s=this.constructor,i=s._$Eh.get(e);if(i!==void 0&&this._$Em!==i){let r=s.getPropertyOptions(i),n=typeof r.converter=="function"?{fromAttribute:r.converter}:r.converter?.fromAttribute!==void 0?r.converter:z;this._$Em=i;let a=n.fromAttribute(t,r.type);this[i]=a??this._$Ej?.get(i)??a,this._$Em=null}}requestUpdate(e,t,s,i=!1,r){if(e!==void 0){let n=this.constructor;if(i===!1&&(r=this[e]),s??=n.getPropertyOptions(e),!((s.hasChanged??K)(r,t)||s.useDefault&&s.reflect&&r===this._$Ej?.get(e)&&!this.hasAttribute(n._$Eu(e,s))))return;this.C(e,t,s)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:s,reflect:i,wrapped:r},n){s&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,n??t??this[e]),r!==!0||n!==void 0)||(this._$AL.has(e)||(this.hasUpdated||s||(t=void 0),this._$AL.set(e,t)),i===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[i,r]of this._$Ep)this[i]=r;this._$Ep=void 0}let s=this.constructor.elementProperties;if(s.size>0)for(let[i,r]of s){let{wrapped:n}=r,a=this[i];n!==!0||this._$AL.has(i)||a===void 0||this.C(i,void 0,r,a)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(s=>s.hostUpdate?.()),this.update(t)):this._$EM()}catch(s){throw e=!1,this._$EM(),s}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};w.elementStyles=[],w.shadowRootOptions={mode:"open"},w[H("elementProperties")]=new Map,w[H("finalized")]=new Map,Bt?.({ReactiveElement:w}),(V.reactiveElementVersions??=[]).push("2.1.2");var nt=globalThis,ft=o=>o,G=nt.trustedTypes,gt=G?G.createPolicy("lit-html",{createHTML:o=>o}):void 0,wt="$lit$",A=`lit$${Math.random().toFixed(9).slice(2)}$`,_t="?"+A,Wt=`<${_t}>`,P=document,O=()=>P.createComment(""),L=o=>o===null||typeof o!="object"&&typeof o!="function",at=Array.isArray,Ft=o=>at(o)||typeof o?.[Symbol.iterator]=="function",tt=`[ 	
\f\r]`,U=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,bt=/-->/g,vt=/>/g,k=RegExp(`>|${tt}(?:([^\\s"'>=/]+)(${tt}*=${tt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),$t=/'/g,yt=/"/g,St=/^(?:script|style|textarea|title)$/i,lt=o=>(e,...t)=>({_$litType$:o,strings:e,values:t}),c=lt(1),v=lt(2),ne=lt(3),M=Symbol.for("lit-noChange"),h=Symbol.for("lit-nothing"),xt=new WeakMap,E=P.createTreeWalker(P,129);function At(o,e){if(!at(o)||!o.hasOwnProperty("raw"))throw Error("invalid template strings array");return gt!==void 0?gt.createHTML(e):e}var Vt=(o,e)=>{let t=o.length-1,s=[],i,r=e===2?"<svg>":e===3?"<math>":"",n=U;for(let a=0;a<t;a++){let l=o[a],u,f,d=-1,x=0;for(;x<l.length&&(n.lastIndex=x,f=n.exec(l),f!==null);)x=n.lastIndex,n===U?f[1]==="!--"?n=bt:f[1]!==void 0?n=vt:f[2]!==void 0?(St.test(f[2])&&(i=RegExp("</"+f[2],"g")),n=k):f[3]!==void 0&&(n=k):n===k?f[0]===">"?(n=i??U,d=-1):f[1]===void 0?d=-2:(d=n.lastIndex-f[2].length,u=f[1],n=f[3]===void 0?k:f[3]==='"'?yt:$t):n===yt||n===$t?n=k:n===bt||n===vt?n=U:(n=k,i=void 0);let S=n===k&&o[a+1].startsWith("/>")?" ":"";r+=n===U?l+Wt:d>=0?(s.push(u),l.slice(0,d)+wt+l.slice(d)+A+S):l+A+(d===-2?a:S)}return[At(o,r+(o[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),s]},D=class o{constructor({strings:e,_$litType$:t},s){let i;this.parts=[];let r=0,n=0,a=e.length-1,l=this.parts,[u,f]=Vt(e,t);if(this.el=o.createElement(u,s),E.currentNode=this.el.content,t===2||t===3){let d=this.el.content.firstChild;d.replaceWith(...d.childNodes)}for(;(i=E.nextNode())!==null&&l.length<a;){if(i.nodeType===1){if(i.hasAttributes())for(let d of i.getAttributeNames())if(d.endsWith(wt)){let x=f[n++],S=i.getAttribute(d).split(A),B=/([.?@])?(.*)/.exec(x);l.push({type:1,index:r,name:B[2],strings:S,ctor:B[1]==="."?st:B[1]==="?"?it:B[1]==="@"?ot:T}),i.removeAttribute(d)}else d.startsWith(A)&&(l.push({type:6,index:r}),i.removeAttribute(d));if(St.test(i.tagName)){let d=i.textContent.split(A),x=d.length-1;if(x>0){i.textContent=G?G.emptyScript:"";for(let S=0;S<x;S++)i.append(d[S],O()),E.nextNode(),l.push({type:2,index:++r});i.append(d[x],O())}}}else if(i.nodeType===8)if(i.data===_t)l.push({type:2,index:r});else{let d=-1;for(;(d=i.data.indexOf(A,d+1))!==-1;)l.push({type:7,index:r}),d+=A.length-1}r++}}static createElement(e,t){let s=P.createElement("template");return s.innerHTML=e,s}};function C(o,e,t=o,s){if(e===M)return e;let i=s!==void 0?t._$Co?.[s]:t._$Cl,r=L(e)?void 0:e._$litDirective$;return i?.constructor!==r&&(i?._$AO?.(!1),r===void 0?i=void 0:(i=new r(o),i._$AT(o,t,s)),s!==void 0?(t._$Co??=[])[s]=i:t._$Cl=i),i!==void 0&&(e=C(o,i._$AS(o,e.values),i,s)),e}var et=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:s}=this._$AD,i=(e?.creationScope??P).importNode(t,!0);E.currentNode=i;let r=E.nextNode(),n=0,a=0,l=s[0];for(;l!==void 0;){if(n===l.index){let u;l.type===2?u=new j(r,r.nextSibling,this,e):l.type===1?u=new l.ctor(r,l.name,l.strings,this,e):l.type===6&&(u=new rt(r,this,e)),this._$AV.push(u),l=s[++a]}n!==l?.index&&(r=E.nextNode(),n++)}return E.currentNode=P,i}p(e){let t=0;for(let s of this._$AV)s!==void 0&&(s.strings!==void 0?(s._$AI(e,s,t),t+=s.strings.length-2):s._$AI(e[t])),t++}},j=class o{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,s,i){this.type=2,this._$AH=h,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=s,this.options=i,this._$Cv=i?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=C(this,e,t),L(e)?e===h||e==null||e===""?(this._$AH!==h&&this._$AR(),this._$AH=h):e!==this._$AH&&e!==M&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):Ft(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==h&&L(this._$AH)?this._$AA.nextSibling.data=e:this.T(P.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:s}=e,i=typeof s=="number"?this._$AC(e):(s.el===void 0&&(s.el=D.createElement(At(s.h,s.h[0]),this.options)),s);if(this._$AH?._$AD===i)this._$AH.p(t);else{let r=new et(i,this),n=r.u(this.options);r.p(t),this.T(n),this._$AH=r}}_$AC(e){let t=xt.get(e.strings);return t===void 0&&xt.set(e.strings,t=new D(e)),t}k(e){at(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,s,i=0;for(let r of e)i===t.length?t.push(s=new o(this.O(O()),this.O(O()),this,this.options)):s=t[i],s._$AI(r),i++;i<t.length&&(this._$AR(s&&s._$AB.nextSibling,i),t.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let s=ft(e).nextSibling;ft(e).remove(),e=s}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},T=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,s,i,r){this.type=1,this._$AH=h,this._$AN=void 0,this.element=e,this.name=t,this._$AM=i,this.options=r,s.length>2||s[0]!==""||s[1]!==""?(this._$AH=Array(s.length-1).fill(new String),this.strings=s):this._$AH=h}_$AI(e,t=this,s,i){let r=this.strings,n=!1;if(r===void 0)e=C(this,e,t,0),n=!L(e)||e!==this._$AH&&e!==M,n&&(this._$AH=e);else{let a=e,l,u;for(e=r[0],l=0;l<r.length-1;l++)u=C(this,a[s+l],t,l),u===M&&(u=this._$AH[l]),n||=!L(u)||u!==this._$AH[l],u===h?e=h:e!==h&&(e+=(u??"")+r[l+1]),this._$AH[l]=u}n&&!i&&this.j(e)}j(e){e===h?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},st=class extends T{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===h?void 0:e}},it=class extends T{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==h)}},ot=class extends T{constructor(e,t,s,i,r){super(e,t,s,i,r),this.type=5}_$AI(e,t=this){if((e=C(this,e,t,0)??h)===M)return;let s=this._$AH,i=e===h&&s!==h||e.capture!==s.capture||e.once!==s.once||e.passive!==s.passive,r=e!==h&&(s===h||i);i&&this.element.removeEventListener(this.name,this,s),r&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},rt=class{constructor(e,t,s){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=s}get _$AU(){return this._$AM._$AU}_$AI(e){C(this,e)}};var Kt=nt.litHtmlPolyfillSupport;Kt?.(D,j),(nt.litHtmlVersions??=[]).push("3.3.3");var kt=(o,e,t)=>{let s=t?.renderBefore??e,i=s._$litPart$;if(i===void 0){let r=t?.renderBefore??null;s._$litPart$=i=new j(e.insertBefore(O(),r),r,void 0,t??{})}return i._$AI(o),i};var ht=globalThis,$=class extends w{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=kt(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return M}};$._$litElement$=!0,$.finalized=!0,ht.litElementHydrateSupport?.({LitElement:$});var Gt=ht.litElementPolyfillSupport;Gt?.({LitElement:$});(ht.litElementVersions??=[]).push("4.2.2");var Yt={attribute:!0,type:String,converter:z,reflect:!1,hasChanged:K},Xt=(o=Yt,e,t)=>{let{kind:s,metadata:i}=t,r=globalThis.litPropertyMetadata.get(i);if(r===void 0&&globalThis.litPropertyMetadata.set(i,r=new Map),s==="setter"&&((o=Object.create(o)).wrapped=!0),r.set(t.name,o),s==="accessor"){let{name:n}=t;return{set(a){let l=e.get.call(this);e.set.call(this,a),this.requestUpdate(n,l,o,!0,a)},init(a){return a!==void 0&&this.C(n,void 0,o,a),a}}}if(s==="setter"){let{name:n}=t;return function(a){let l=this[n];e.call(this,a),this.requestUpdate(n,l,o,!0,a)}}throw Error("Unsupported decorator location: "+s)};function _(o){return(e,t)=>typeof t=="object"?Xt(o,e,t):((s,i,r)=>{let n=i.hasOwnProperty(r);return i.constructor.createProperty(r,s),n?Object.getOwnPropertyDescriptor(i,r):void 0})(o,e,t)}function b(o){return _({...o,state:!0,attribute:!1})}var X=class{constructor(e){this.hass=e}send(e,t={}){return this.hass().connection.sendMessagePromise({type:`lightstage/${e}`,...t})}home(){return this.send("home")}run(e,t={}){return this.send("run",{operation:e,data:t})}status(){return this.run("status")}preview(e){return this.send("preview",{scene:e})}async sceneText(e){return(await this.send("scene_text",{scene_id:e})).text}subscribe(e){return this.hass().connection.subscribeMessage(t=>e(t.changed),{type:"lightstage/subscribe"})}};function R(o){let e=o;return e&&typeof e.message=="string"?e.message:String(o)}function Et(o,e){let t=[],s=[],i=a=>{a&&a.length>=2&&(t.push(a[0]),s.push(a[1]))};for(let a of o?.rooms??[])(a.outline??[]).forEach(i);for(let a of o?.anchors??[])i(a.at);for(let a of o?.fixtures??[])(a.path??[]).forEach(i);for(let a of e)i(a.at);if(!t.length)return{x:-2,y:-2,w:4,h:4};let r=Math.min(...t)-.7,n=Math.min(...s)-.7;return{x:r,y:n,w:Math.max(...t)+.7-r,h:Math.max(...s)+.7-n}}function Z(o,e,t,s){let i=Math.max(s.w,s.h)*4,r=Math.min(Math.max(o.w/t,1),i),n=r/o.w;return{x:e.x-(e.x-o.x)*n,y:e.y-(e.y-o.y)*n,w:r,h:o.h*n}}function Pt(o,e,t){return{...o,x:o.x-e,y:o.y-t}}function q(o,e,t,s){let i=Math.max(o.w/e.width,o.h/e.height),r=(e.width*i-o.w)/2,n=(e.height*i-o.h)/2;return{x:o.x-r+(t-e.left)*i,y:o.y-n+(s-e.top)*i,metresPerPixel:i}}function Mt(o){let e=`${o.fixture}/`;if(!o.label.startsWith(e))return null;let t=o.label.slice(e.length);return t.length<=3?t:null}function Zt(o){return"#"+o.slice(0,3).map(e=>Math.round(Math.min(255,Math.max(0,e))).toString(16).padStart(2,"0")).join("")}function Ct(o,e){if(!o.entity)return{fill:null,glow:0,text:"no bulb yet"};if(!e)return{fill:null,glow:0,text:"not in Home Assistant",faded:!0};if(e.state==="unavailable"||e.state==="unknown")return{fill:null,glow:0,text:"not answering",faded:!0};if(e.state!=="on")return{fill:null,glow:0,text:"off"};let t=typeof e.attributes.brightness=="number"?e.attributes.brightness:255,s=Array.isArray(e.attributes.rgb_color)?e.attributes.rgb_color:[255,214,140],i=Math.max(1,Math.round(t/255*100));return{fill:Zt(s),glow:.25+.75*(t/255),text:`on, ${i}%`}}function Tt(o){let e=parseInt(o.slice(1),16),t=e>>16&255,s=e>>8&255,i=e&255;return .299*t+.587*s+.114*i>140?"#111111":"#ffffff"}function Rt(o){let e=o.length||1;return{x:o.reduce((t,s)=>t+s[0],0)/e,y:o.reduce((t,s)=>t+s[1],0)/e}}var p=100,It=.11,Jt=.17,y=class extends ${constructor(){super(...arguments);this.spots=[];this.looks=new Map;this.selected=null;this.pointers=new Map;this.moved=0;this.downLabel=null;this.size={width:600,height:400};this.u=1;this.r=It*p;this.onDown=t=>{if(t.currentTarget.setPointerCapture(t.pointerId),this.pointers.size===0){this.moved=0;let s=t.composedPath().find(i=>i instanceof Element&&i.hasAttribute("data-label"));this.downLabel=s?s.getAttribute("data-label"):null}this.pointers.set(t.pointerId,{x:t.clientX,y:t.clientY})};this.onMove=t=>{let s=this.pointers.get(t.pointerId);if(!s)return;let i=this.view??this.bounds,r=this.box(),n={x:t.clientX,y:t.clientY},a=q(i,r,0,0).metresPerPixel;if(this.pointers.size===1){let l=n.x-s.x,u=n.y-s.y;this.moved+=Math.abs(l)+Math.abs(u),this.moved>6&&(this.view=Pt(i,l*a,u*a))}else if(this.pointers.size===2){let l=[...this.pointers.entries()].find(([d])=>d!==t.pointerId)[1],u=Math.hypot(s.x-l.x,s.y-l.y),f=Math.hypot(n.x-l.x,n.y-l.y);if(this.moved+=10,u>0&&f>0){let d=q(i,r,(n.x+l.x)/2,(n.y+l.y)/2);this.view=Z(i,d,f/u,this.bounds)}}this.pointers.set(t.pointerId,n)};this.onUp=t=>{this.pointers.delete(t.pointerId)&&this.pointers.size===0&&this.moved<=6&&t.type==="pointerup"&&this.dispatchEvent(new CustomEvent("spot-selected",{detail:{label:this.downLabel}}))};this.onWheel=t=>{t.preventDefault();let s=this.view??this.bounds,i=q(s,this.box(),t.clientX,t.clientY);this.view=Z(s,i,Math.exp(-t.deltaY*.0015),this.bounds)};this.onKey=(t,s)=>{(t.key==="Enter"||t.key===" ")&&(t.preventDefault(),this.dispatchEvent(new CustomEvent("spot-selected",{detail:{label:s}})))}}connectedCallback(){super.connectedCallback(),this.observer=new ResizeObserver(t=>{let{width:s,height:i}=t[0].contentRect;s&&i&&(this.size={width:s,height:i})}),this.observer.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.observer?.disconnect()}get bounds(){return Et(this.floor,this.spots)}fit(){this.view=void 0}zoom(t){let s=this.view??this.bounds;this.view=Z(s,{x:s.x+s.w/2,y:s.y+s.h/2},t,this.bounds)}willUpdate(){this.floor?.id!==this.shownFloor&&(this.shownFloor=this.floor?.id,this.view=void 0)}box(){return this.renderRoot.querySelector("svg").getBoundingClientRect()}render(){let t=this.view??this.bounds,s=this.floor,i={left:0,top:0,...this.size};this.u=q(t,i,0,0).metresPerPixel*p,this.r=Math.min(Math.max(It*p,8*this.u),Jt*p);let r=this.u;return c`
      <svg
        style="--u:${r}"
        viewBox="${t.x*p} ${t.y*p} ${t.w*p} ${t.h*p}"
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label="Plan of floor ${s?.name??s?.id??""}"
        @pointerdown=${this.onDown}
        @pointermove=${this.onMove}
        @pointerup=${this.onUp}
        @pointercancel=${this.onUp}
        @wheel=${this.onWheel}
      >
        ${(s?.rooms??[]).map(n=>this.room(n))}
        ${(s?.fixtures??[]).map(n=>n.shape==="path"&&n.path?v`<polyline class="strip"
                points=${n.path.map(a=>`${a[0]*p},${a[1]*p}`).join(" ")} />`:h)}
        ${(s?.anchors??[]).map(n=>v`
            <path class="anchor" d="M${n.at[0]*p-6*r},${n.at[1]*p}h${12*r}M${n.at[0]*p},${n.at[1]*p-6*r}v${12*r}" />
            <text class="anchorname" x=${n.at[0]*p+9*r} y=${n.at[1]*p+4*r}>
              ${n.id}
            </text>`)}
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
    `}room(t){if(!t.outline?.length)return h;let s=Rt(t.outline),i=Math.min(...t.outline.map(r=>r[1]));return v`
      <polygon class="room"
        points=${t.outline.map(r=>`${r[0]*p},${r[1]*p}`).join(" ")} />
      <text class="roomname" x=${s.x*p} y=${i*p+18*this.u}>
        ${t.name??t.id}
      </text>`}halo(t){let s=this.looks.get(t.label);return!s?.fill||s.glow<=0?h:v`<circle class="halo" cx=${t.at[0]*p} cy=${t.at[1]*p}
      r=${this.r*(1.7+1.1*s.glow)} fill=${s.fill} />`}spot(t){let s=this.looks.get(t.label),i=t.at[0]*p,r=t.at[1]*p,n=Mt(t),a=["spot",t.entity?"":"waiting",t.estimated?"estimated":"",s?.fill?"lit":"",s?.faded?"faded":"",this.selected===t.label?"selected":""].join(" ");return v`
      <g class=${a} data-label=${t.label} tabindex="0" role="button"
        aria-label="${t.label}: ${s?.text??""}"
        @keydown=${l=>this.onKey(l,t.label)}>
        <circle class="hit" cx=${i} cy=${r}
          r=${Math.max(this.r,Math.min(18*this.u,.175*p))} />
        ${this.selected===t.label?v`<circle class="ring" cx=${i} cy=${r} r=${this.r+4*this.u} />`:h}
        <circle class="bulb" cx=${i} cy=${r} r=${this.r}
          style=${s?.fill?`fill:${s.fill}`:""} />
        ${n?v`<text class="number" x=${i} y=${r+this.r*.4}
                style="font-size:${this.r*1.15}px;${s?.fill?`fill:${Tt(s.fill)}`:""}">${n}</text>`:t.label!==t.fixture?v`<text class="label" x=${i} y=${r+this.r+13*this.u}>${t.label}</text>`:h}
      </g>`}fixtureNames(){let t=new Map;for(let s of this.spots)t.set(s.fixture,[...t.get(s.fixture)??[],s]);return[...t.entries()].map(([s,i])=>{let r=i.reduce((a,l)=>a+l.at[0],0)/i.length,n=Math.max(...i.map(a=>a.at[1]));return v`<text class="label" x=${r*p} y=${n*p+this.r+13*this.u}>${s}</text>`})}};y.styles=N`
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
  `,m([_({attribute:!1})],y.prototype,"floor",2),m([_({attribute:!1})],y.prototype,"spots",2),m([_({attribute:!1})],y.prototype,"looks",2),m([_()],y.prototype,"selected",2),m([b()],y.prototype,"view",2),m([b()],y.prototype,"size",2);customElements.get("ls-plan")||customElements.define("ls-plan",y);var Qt=`version: 1
name: New scene
level: 40%
layers:
  - where: all
    colour: warm_white
`,te=1200,g=class extends ${constructor(){super(...arguments);this.narrow=!1;this.selected=null;this.sceneId=null;this.editing=!1;this.text="";this.step=0;this.running=!1;this.busy=!1;this.api=new X(()=>this._hass);this.started=!1;this.onVisible=()=>{document.visibilityState==="visible"&&this.started&&this.load()};this.toggleMenu=()=>{this.dispatchEvent(new Event("hass-toggle-menu",{bubbles:!0,composed:!0}))}}set hass(t){let s=this._hass;this._hass=t,this.started||(this.started=!0,this.start()),(!s||this.lightsChanged(s,t))&&this.requestUpdate()}get hass(){return this._hass}lightsChanged(t,s){for(let i of this.home?.spots??[])if(i.entity&&t.states[i.entity]!==s.states[i.entity])return!0;return!1}async start(){await this.load();try{this.unsubscribe=await this.api.subscribe(t=>this.heard(t))}catch(t){this.problem=R(t)}}connectedCallback(){super.connectedCallback(),document.addEventListener("visibilitychange",this.onVisible)}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("visibilitychange",this.onVisible),this.unsubscribe?.(),this.unsubscribe=void 0,this.started=!1,window.clearInterval(this.runTimer)}async load(){try{this.home=await this.api.home(),this.problem=void 0;let t=this.home.layout.floors.map(s=>s.id);(!this.floorId||!t.includes(this.floorId))&&(this.floorId=t[0]),this.selected&&!this.home.spots.some(s=>s.label===this.selected)&&(this.selected=null)}catch(t){this.problem=R(t)}}heard(t){if(t==="player"){this.api.status().then(s=>{this.home&&(this.home={...this.home,status:s})});return}window.clearTimeout(this.reloadTimer),this.reloadTimer=window.setTimeout(async()=>{await this.load(),this.sceneId&&!this.home?.scenes.some(s=>s.scene_id===this.sceneId)?this.closeScene():this.sceneId!==null&&this.refreshPreview()},60)}say(t,s=!1){this.toast={text:t,bad:s},window.clearTimeout(this.toastTimer),s||(this.toastTimer=window.setTimeout(()=>this.toast=void 0,5e3))}async openScene(t){if(this.sceneId===t&&!this.editing){this.closeScene();return}this.stopRunning(),this.sceneId=t,this.editing=!1,this.step=0,this.preview=void 0,this.previewProblem=void 0;try{this.text=await this.api.sceneText(t)}catch(s){this.say(R(s),!0)}await this.refreshPreview()}newScene(){this.stopRunning(),this.sceneId="",this.editing=!0,this.text=Qt,this.step=0,this.refreshPreview()}closeScene(){this.stopRunning(),this.sceneId=null,this.editing=!1,this.preview=void 0,this.previewProblem=void 0}get sceneToSend(){return this.editing||this.sceneId===""?this.text:this.sceneId??""}async refreshPreview(){let t=this.sceneToSend;try{let s=await this.api.preview(t);if(t!==this.sceneToSend)return;this.preview=s,this.previewProblem=void 0,this.step>=s.steps.length&&(this.step=0)}catch(s){if(t!==this.sceneToSend)return;this.preview=void 0,this.previewProblem=R(s),this.stopRunning()}}onType(t){this.text=t.target.value,window.clearTimeout(this.typingTimer),this.typingTimer=window.setTimeout(()=>{this.refreshPreview()},450)}toStep(t){let s=this.preview?.steps.length??0;s&&(this.step=(t%s+s)%s)}toggleRunning(){if(this.running){this.stopRunning();return}this.running=!0,this.runTimer=window.setInterval(()=>this.toStep(this.step+1),te)}stopRunning(){this.running=!1,window.clearInterval(this.runTimer)}async act(t){this.busy=!0;try{await t()}catch(s){this.say(R(s),!0)}finally{this.busy=!1}}play(){return this.act(async()=>{let s=(await this.api.run("play_scene",{scene:this.sceneToSend})).not_as_asked?.length??0;this.say(s?`Playing, but ${s} light${s===1?" did":"s did"} not answer.`:`Playing ${this.preview?.report.name??"the scene"} on the lights.`,s>0)})}stop(t){return this.act(async()=>{let i=(await this.api.run("stop",{restore:t})).restored?.length??0;this.say(t?`Stopped. ${i} light${i===1?"":"s"} put back as ${i===1?"it was":"they were"}.`:"Stopped. The lights are left as they are.")})}save(){return this.act(async()=>{let t={scene:this.text};this.sceneId&&(t.scene_id=this.sceneId);let s=await this.api.run("save_scene",t);this.sceneId=s.scene_id,this.editing=!1,this.say("Saved. It is now a scene anyone in the home can turn on.")})}deleteScene(){let t=this.sceneId;return!t||!window.confirm(`Delete the scene "${this.preview?.report.name??t}"?`)?Promise.resolve():this.act(async()=>{await this.api.run("delete_scene",{scene_id:t}),this.closeScene(),this.say("Deleted.")})}async cancelEdit(){if(this.sceneId===""){this.closeScene();return}this.editing=!1,this.sceneId&&(this.text=await this.api.sceneText(this.sceneId),await this.refreshPreview())}get floorSpots(){return(this.home?.spots??[]).filter(t=>t.floor===this.floorId)}get previewing(){return this.sceneId!==null&&!!this.preview?.steps.length}looks(){let t=new Map,s=this.previewing?this.preview.steps[this.step]:void 0;for(let i of this.floorSpots){if(!s){t.set(i.label,Ct(i,i.entity?this._hass?.states[i.entity]:void 0));continue}let r=s[i.label];r?t.set(i.label,{fill:r.on?r.fill:null,glow:r.on?.7:0,text:r.text}):t.set(i.label,{fill:null,glow:0,faded:!0,text:i.entity?"not set by this scene":"no bulb yet"})}return t}render(){if(this.problem&&!this.home)return c`<div class="empty"><h2>Lightstage could not load</h2><p>${this.problem}</p></div>`;if(!this.home)return c`<div class="empty"><p>Loading…</p></div>`;let t=this.home.layout.floors,s=t.find(r=>r.id===this.floorId),i=this.looks();return c`
      <header>
        ${this.narrow?c`<button class="icon" aria-label="Menu" @click=${this.toggleMenu}>☰</button>`:h}
        <h1>Lightstage</h1>
        ${t.length>1?c`<nav aria-label="Floors">
              ${t.map(r=>c`<button
                    class="tab ${r.id===this.floorId?"on":""}"
                    aria-pressed=${r.id===this.floorId}
                    @click=${()=>{this.floorId=r.id,this.selected=null}}
                  >
                    ${r.name??r.id}
                  </button>`)}
            </nav>`:h}
        <span class="grow"></span>
        ${this.statusChip()}
      </header>
      <main>
        <section class="plan">
          ${t.length?c`<ls-plan
                  .floor=${s}
                  .spots=${this.floorSpots}
                  .looks=${i}
                  .selected=${this.selected}
                  @spot-selected=${r=>this.selected=r.detail.label}
                ></ls-plan>
                <div class="mode ${this.previewing?"preview":""}">
                  ${this.previewing?c`Preview of <b>${this.preview.report.name}</b>${this.preview.steps.length>1?c`, step ${this.step+1} of ${this.preview.steps.length}`:h}.
                        No light is touched.`:c`The lights as they are now.`}
                </div>
                ${this.spotCard(i)}`:c`<div class="empty">
                <h2>No layout yet</h2>
                <p>
                  Lightstage needs to know where the lights are. An agent can set a home up with
                  you through the Lightstage tools, or you can try the made-up example house by
                  removing Lightstage and adding it again with the example house ticked.
                </p>
                <p>Drawing a layout here is not built yet.</p>
              </div>`}
        </section>
        <aside>${this.scenesCard()}</aside>
      </main>
      ${this.toast?c`<div class="toast ${this.toast.bad?"bad":""}" role="status">
            <span>${this.toast.text}</span>
            <button class="icon" aria-label="Dismiss" @click=${()=>this.toast=void 0}>
              ×
            </button>
          </div>`:h}
    `}statusChip(){let t=this.home.status;return t.playing?c`<span class="status">
      <span class="dot"></span>
      <span class="what"
        >${t.playing}${t.moving?c` · step ${(t.step??0)+1}`:h}</span
      >
      <button ?disabled=${this.busy} @click=${()=>this.stop(!0)} title="Stop and put the lights back as they were">
        Stop
      </button>
      <button class="plain" ?disabled=${this.busy} @click=${()=>this.stop(!1)} title="Stop and leave the lights as the scene set them">
        Keep
      </button>
    </span>`:t.last_stop&&t.last_stop!=="it was stopped"?c`<span class="status quiet" title="Why the last scene stopped"
            >Stopped: ${t.last_stop}</span
          >`:h}spotCard(t){let s=this.home.spots.find(a=>a.label===this.selected);if(!s)return h;let r=(s.entity?this._hass?.states[s.entity]:void 0)?.attributes.friendly_name,n=t.get(s.label);return c`<div class="card spotcard">
      <div class="row">
        <h2>${s.label}</h2>
        <button class="icon" aria-label="Close" @click=${()=>this.selected=null}>×</button>
      </div>
      <dl>
        <dt>${this.previewing?"In this step":"Now"}</dt>
        <dd>${n?.text??""}</dd>
        <dt>Bulb</dt>
        <dd>
          ${s.entity?c`${r??s.entity}<br /><code>${s.entity}</code>`:c`No bulb matched to this spot yet.`}
        </dd>
        <dt>Where</dt>
        <dd>
          ${s.room??"no room"}, at ${s.at[0]}, ${s.at[1]} m, ${s.at[2]} m
          high${s.estimated?c` <em>(estimated, not measured)</em>`:h}
        </dd>
        <dt>Kind</dt>
        <dd>${s.role}, ${s.mount}, beam ${s.beam}</dd>
        ${s.fixture!==s.label?c`<dt>Fixture</dt><dd>${s.fixture}</dd>`:h}
        ${s.switch?c`<dt>Wall switch</dt><dd>${s.switch}: it loses power when that is off</dd>`:h}
      </dl>
    </div>`}scenesCard(){let t=this.home.scenes;return c`<div class="card">
      <div class="row">
        <h2>Scenes</h2>
        <button ?disabled=${this.sceneId===""} @click=${this.newScene}>New</button>
      </div>
      ${t.length?c`<ul class="scenes">
            ${t.map(s=>c`<li>
                  <button
                    class="scene ${s.scene_id===this.sceneId?"on":""}"
                    aria-pressed=${s.scene_id===this.sceneId}
                    @click=${()=>this.openScene(s.scene_id)}
                  >
                    <span class="name">${s.name}</span>
                    ${s.moves?c`<span class="tag">moves</span>`:h}
                    ${s.description?c`<span class="about">${s.description}</span>`:h}
                  </button>
                </li>`)}
          </ul>`:c`<p class="hint">No scenes saved yet.</p>`}
      ${this.sceneId!==null?this.sceneDetail():h}
    </div>`}sceneDetail(){let t=this.preview?.report,s=this.preview?.steps.length??0,i=Object.entries(t?.cost??{});return c`<div class="detail">
      ${this.previewProblem?c`<p class="bad">${this.previewProblem}</p>`:h}
      ${t?c`
            <p class=${t.ok?"good":"bad"}>
              ${t.ok?c`Ready: ${t.lights} light${t.lights===1?"":"s"}${t.moves?c`, ${t.steps} steps of ${t.step_seconds} s`:h}.`:c`This scene cannot play yet.`}
            </p>
            ${this.list("",t.problems,"bad")}
            ${this.list("",t.notes)}
            ${t.waiting.length?c`<p class="hint">Waiting for a bulb: ${t.waiting.join(", ")}.</p>`:h}
            ${this.list("These lights cannot do what was asked:",t.cannot)}
            ${i.map(([r,n])=>c`<p class="hint ${n.fits?"":"bad"}">
                  ${n.commands} command${n.commands===1?"":"s"} a step${i.length>1?c` on ${r}`:h};
                  the network takes ${n.commands_per_second} a second.
                </p>`)}
          `:h}
      ${s>1?c`<div class="steps">
            <button class="icon" aria-label="Previous step" @click=${()=>this.toStep(this.step-1)}>
              ‹
            </button>
            <input
              type="range"
              min="0"
              max=${s-1}
              .value=${String(this.step)}
              aria-label="Step"
              @input=${r=>this.toStep(Number(r.target.value))}
            />
            <button class="icon" aria-label="Next step" @click=${()=>this.toStep(this.step+1)}>
              ›
            </button>
            <button @click=${this.toggleRunning}>${this.running?"Pause":"Run preview"}</button>
          </div>`:h}
      ${this.editing?c`<textarea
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
            </div>`:c`<div class="buttons">
            <button class="primary" ?disabled=${this.busy||!t?.ok} @click=${this.play}>
              Play on the lights
            </button>
            <button @click=${()=>this.editing=!0}>Edit as text</button>
            <button class="plain" ?disabled=${this.busy} @click=${this.deleteScene}>Delete</button>
            <button class="plain" @click=${()=>this.closeScene()}>Close</button>
          </div>`}
    </div>`}list(t,s,i=""){return s.length?c`${t?c`<p class="hint">${t}</p>`:h}
      <ul class="lines ${i}">
        ${s.map(r=>c`<li>${r}</li>`)}
      </ul>`:h}};g.styles=N`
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
  `,m([_({type:Boolean,reflect:!0})],g.prototype,"narrow",2),m([b()],g.prototype,"home",2),m([b()],g.prototype,"problem",2),m([b()],g.prototype,"floorId",2),m([b()],g.prototype,"selected",2),m([b()],g.prototype,"sceneId",2),m([b()],g.prototype,"editing",2),m([b()],g.prototype,"text",2),m([b()],g.prototype,"preview",2),m([b()],g.prototype,"previewProblem",2),m([b()],g.prototype,"step",2),m([b()],g.prototype,"running",2),m([b()],g.prototype,"busy",2),m([b()],g.prototype,"toast",2);customElements.get("lightstage-panel")||customElements.define("lightstage-panel",g);export{g as LightstagePanel};
