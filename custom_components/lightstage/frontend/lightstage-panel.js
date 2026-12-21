var re=Object.defineProperty;var ae=Object.getOwnPropertyDescriptor;var m=(r,i,t,e)=>{for(var s=e>1?void 0:e?ae(i,t):i,n=r.length-1,o;n>=0;n--)(o=r[n])&&(s=(e?o(i,t,s):o(s))||s);return e&&s&&re(i,t,s),s};var J=globalThis,Q=J.ShadowRoot&&(J.ShadyCSS===void 0||J.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,mt=Symbol(),St=new WeakMap,W=class{constructor(i,t,e){if(this._$cssResult$=!0,e!==mt)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=i,this.t=t}get styleSheet(){let i=this.o,t=this.t;if(Q&&i===void 0){let e=t!==void 0&&t.length===1;e&&(i=St.get(t)),i===void 0&&((this.o=i=new CSSStyleSheet).replaceSync(this.cssText),e&&St.set(t,i))}return i}toString(){return this.cssText}},Et=r=>new W(typeof r=="string"?r:r+"",void 0,mt),q=(r,...i)=>{let t=r.length===1?r[0]:i.reduce((e,s,n)=>e+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(s)+r[n+1],r[0]);return new W(t,r,mt)},Pt=(r,i)=>{if(Q)r.adoptedStyleSheets=i.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of i){let e=document.createElement("style"),s=J.litNonce;s!==void 0&&e.setAttribute("nonce",s),e.textContent=t.cssText,r.appendChild(e)}},ft=Q?r=>r:r=>r instanceof CSSStyleSheet?(i=>{let t="";for(let e of i.cssRules)t+=e.cssText;return Et(t)})(r):r;var{is:le,defineProperty:he,getOwnPropertyDescriptor:ce,getOwnPropertyNames:de,getOwnPropertySymbols:ue,getPrototypeOf:pe}=Object,tt=globalThis,Ct=tt.trustedTypes,me=Ct?Ct.emptyScript:"",fe=tt.reactiveElementPolyfillSupport,V=(r,i)=>r,K={toAttribute(r,i){switch(i){case Boolean:r=r?me:null;break;case Object:case Array:r=r==null?r:JSON.stringify(r)}return r},fromAttribute(r,i){let t=r;switch(i){case Boolean:t=r!==null;break;case Number:t=r===null?null:Number(r);break;case Object:case Array:try{t=JSON.parse(r)}catch{t=null}}return t}},et=(r,i)=>!le(r,i),Tt={attribute:!0,type:String,converter:K,reflect:!1,useDefault:!1,hasChanged:et};Symbol.metadata??=Symbol("metadata"),tt.litPropertyMetadata??=new WeakMap;var C=class extends HTMLElement{static addInitializer(i){this._$Ei(),(this.l??=[]).push(i)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(i,t=Tt){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(i)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(i,t),!t.noAccessor){let e=Symbol(),s=this.getPropertyDescriptor(i,e,t);s!==void 0&&he(this.prototype,i,s)}}static getPropertyDescriptor(i,t,e){let{get:s,set:n}=ce(this.prototype,i)??{get(){return this[t]},set(o){this[t]=o}};return{get:s,set(o){let l=s?.call(this);n?.call(this,o),this.requestUpdate(i,l,e)},configurable:!0,enumerable:!0}}static getPropertyOptions(i){return this.elementProperties.get(i)??Tt}static _$Ei(){if(this.hasOwnProperty(V("elementProperties")))return;let i=pe(this);i.finalize(),i.l!==void 0&&(this.l=[...i.l]),this.elementProperties=new Map(i.elementProperties)}static finalize(){if(this.hasOwnProperty(V("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(V("properties"))){let t=this.properties,e=[...de(t),...ue(t)];for(let s of e)this.createProperty(s,t[s])}let i=this[Symbol.metadata];if(i!==null){let t=litPropertyMetadata.get(i);if(t!==void 0)for(let[e,s]of t)this.elementProperties.set(e,s)}this._$Eh=new Map;for(let[t,e]of this.elementProperties){let s=this._$Eu(t,e);s!==void 0&&this._$Eh.set(s,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(i){let t=[];if(Array.isArray(i)){let e=new Set(i.flat(1/0).reverse());for(let s of e)t.unshift(ft(s))}else i!==void 0&&t.push(ft(i));return t}static _$Eu(i,t){let e=t.attribute;return e===!1?void 0:typeof e=="string"?e:typeof i=="string"?i.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(i=>this.enableUpdating=i),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(i=>i(this))}addController(i){(this._$EO??=new Set).add(i),this.renderRoot!==void 0&&this.isConnected&&i.hostConnected?.()}removeController(i){this._$EO?.delete(i)}_$E_(){let i=new Map,t=this.constructor.elementProperties;for(let e of t.keys())this.hasOwnProperty(e)&&(i.set(e,this[e]),delete this[e]);i.size>0&&(this._$Ep=i)}createRenderRoot(){let i=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Pt(i,this.constructor.elementStyles),i}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(i=>i.hostConnected?.())}enableUpdating(i){}disconnectedCallback(){this._$EO?.forEach(i=>i.hostDisconnected?.())}attributeChangedCallback(i,t,e){this._$AK(i,e)}_$ET(i,t){let e=this.constructor.elementProperties.get(i),s=this.constructor._$Eu(i,e);if(s!==void 0&&e.reflect===!0){let n=(e.converter?.toAttribute!==void 0?e.converter:K).toAttribute(t,e.type);this._$Em=i,n==null?this.removeAttribute(s):this.setAttribute(s,n),this._$Em=null}}_$AK(i,t){let e=this.constructor,s=e._$Eh.get(i);if(s!==void 0&&this._$Em!==s){let n=e.getPropertyOptions(s),o=typeof n.converter=="function"?{fromAttribute:n.converter}:n.converter?.fromAttribute!==void 0?n.converter:K;this._$Em=s;let l=o.fromAttribute(t,n.type);this[s]=l??this._$Ej?.get(s)??l,this._$Em=null}}requestUpdate(i,t,e,s=!1,n){if(i!==void 0){let o=this.constructor;if(s===!1&&(n=this[i]),e??=o.getPropertyOptions(i),!((e.hasChanged??et)(n,t)||e.useDefault&&e.reflect&&n===this._$Ej?.get(i)&&!this.hasAttribute(o._$Eu(i,e))))return;this.C(i,t,e)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(i,t,{useDefault:e,reflect:s,wrapped:n},o){e&&!(this._$Ej??=new Map).has(i)&&(this._$Ej.set(i,o??t??this[i]),n!==!0||o!==void 0)||(this._$AL.has(i)||(this.hasUpdated||e||(t=void 0),this._$AL.set(i,t)),s===!0&&this._$Em!==i&&(this._$Eq??=new Set).add(i))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let i=this.scheduleUpdate();return i!=null&&await i,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[s,n]of this._$Ep)this[s]=n;this._$Ep=void 0}let e=this.constructor.elementProperties;if(e.size>0)for(let[s,n]of e){let{wrapped:o}=n,l=this[s];o!==!0||this._$AL.has(s)||l===void 0||this.C(s,void 0,n,l)}}let i=!1,t=this._$AL;try{i=this.shouldUpdate(t),i?(this.willUpdate(t),this._$EO?.forEach(e=>e.hostUpdate?.()),this.update(t)):this._$EM()}catch(e){throw i=!1,this._$EM(),e}i&&this._$AE(t)}willUpdate(i){}_$AE(i){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(i)),this.updated(i)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(i){return!0}update(i){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(i){}firstUpdated(i){}};C.elementStyles=[],C.shadowRootOptions={mode:"open"},C[V("elementProperties")]=new Map,C[V("finalized")]=new Map,fe?.({ReactiveElement:C}),(tt.reactiveElementVersions??=[]).push("2.1.2");var bt=globalThis,Mt=r=>r,it=bt.trustedTypes,Rt=it?it.createPolicy("lit-html",{createHTML:r=>r}):void 0,vt="$lit$",T=`lit$${Math.random().toFixed(9).slice(2)}$`,yt="?"+T,ge=`<${yt}>`,F=document,Y=()=>F.createComment(""),X=r=>r===null||typeof r!="object"&&typeof r!="function",$t=Array.isArray,Ut=r=>$t(r)||typeof r?.[Symbol.iterator]=="function",gt=`[ 	
\f\r]`,G=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,It=/-->/g,Nt=/>/g,O=RegExp(`>|${gt}(?:([^\\s"'>=/]+)(${gt}*=${gt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Ot=/'/g,Ht=/"/g,Dt=/^(?:script|style|textarea|title)$/i,xt=r=>(i,...t)=>({_$litType$:r,strings:i,values:t}),h=xt(1),_=xt(2),ze=xt(3),U=Symbol.for("lit-noChange"),d=Symbol.for("lit-nothing"),Ft=new WeakMap,H=F.createTreeWalker(F,129);function zt(r,i){if(!$t(r)||!r.hasOwnProperty("raw"))throw Error("invalid template strings array");return Rt!==void 0?Rt.createHTML(i):i}var jt=(r,i)=>{let t=r.length-1,e=[],s,n=i===2?"<svg>":i===3?"<math>":"",o=G;for(let l=0;l<t;l++){let a=r[l],c,u,p=-1,y=0;for(;y<a.length&&(o.lastIndex=y,u=o.exec(a),u!==null);)y=o.lastIndex,o===G?u[1]==="!--"?o=It:u[1]!==void 0?o=Nt:u[2]!==void 0?(Dt.test(u[2])&&(s=RegExp("</"+u[2],"g")),o=O):u[3]!==void 0&&(o=O):o===O?u[0]===">"?(o=s??G,p=-1):u[1]===void 0?p=-2:(p=o.lastIndex-u[2].length,c=u[1],o=u[3]===void 0?O:u[3]==='"'?Ht:Ot):o===Ht||o===Ot?o=O:o===It||o===Nt?o=G:(o=O,s=void 0);let f=o===O&&r[l+1].startsWith("/>")?" ":"";n+=o===G?a+ge:p>=0?(e.push(c),a.slice(0,p)+vt+a.slice(p)+T+f):a+T+(p===-2?l:f)}return[zt(r,n+(r[t]||"<?>")+(i===2?"</svg>":i===3?"</math>":"")),e]},Z=class r{constructor({strings:i,_$litType$:t},e){let s;this.parts=[];let n=0,o=0,l=i.length-1,a=this.parts,[c,u]=jt(i,t);if(this.el=r.createElement(c,e),H.currentNode=this.el.content,t===2||t===3){let p=this.el.content.firstChild;p.replaceWith(...p.childNodes)}for(;(s=H.nextNode())!==null&&a.length<l;){if(s.nodeType===1){if(s.hasAttributes())for(let p of s.getAttributeNames())if(p.endsWith(vt)){let y=u[o++],f=s.getAttribute(p).split(T),w=/([.?@])?(.*)/.exec(y);a.push({type:1,index:n,name:w[2],strings:f,ctor:w[1]==="."?nt:w[1]==="?"?ot:w[1]==="@"?rt:z}),s.removeAttribute(p)}else p.startsWith(T)&&(a.push({type:6,index:n}),s.removeAttribute(p));if(Dt.test(s.tagName)){let p=s.textContent.split(T),y=p.length-1;if(y>0){s.textContent=it?it.emptyScript:"";for(let f=0;f<y;f++)s.append(p[f],Y()),H.nextNode(),a.push({type:2,index:++n});s.append(p[y],Y())}}}else if(s.nodeType===8)if(s.data===yt)a.push({type:2,index:n});else{let p=-1;for(;(p=s.data.indexOf(T,p+1))!==-1;)a.push({type:7,index:n}),p+=T.length-1}n++}}static createElement(i,t){let e=F.createElement("template");return e.innerHTML=i,e}};function D(r,i,t=r,e){if(i===U)return i;let s=e!==void 0?t._$Co?.[e]:t._$Cl,n=X(i)?void 0:i._$litDirective$;return s?.constructor!==n&&(s?._$AO?.(!1),n===void 0?s=void 0:(s=new n(r),s._$AT(r,t,e)),e!==void 0?(t._$Co??=[])[e]=s:t._$Cl=s),s!==void 0&&(i=D(r,s._$AS(r,i.values),s,e)),i}var st=class{constructor(i,t){this._$AV=[],this._$AN=void 0,this._$AD=i,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(i){let{el:{content:t},parts:e}=this._$AD,s=(i?.creationScope??F).importNode(t,!0);H.currentNode=s;let n=H.nextNode(),o=0,l=0,a=e[0];for(;a!==void 0;){if(o===a.index){let c;a.type===2?c=new j(n,n.nextSibling,this,i):a.type===1?c=new a.ctor(n,a.name,a.strings,this,i):a.type===6&&(c=new at(n,this,i)),this._$AV.push(c),a=e[++l]}o!==a?.index&&(n=H.nextNode(),o++)}return H.currentNode=F,s}p(i){let t=0;for(let e of this._$AV)e!==void 0&&(e.strings!==void 0?(e._$AI(i,e,t),t+=e.strings.length-2):e._$AI(i[t])),t++}},j=class r{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(i,t,e,s){this.type=2,this._$AH=d,this._$AN=void 0,this._$AA=i,this._$AB=t,this._$AM=e,this.options=s,this._$Cv=s?.isConnected??!0}get parentNode(){let i=this._$AA.parentNode,t=this._$AM;return t!==void 0&&i?.nodeType===11&&(i=t.parentNode),i}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(i,t=this){i=D(this,i,t),X(i)?i===d||i==null||i===""?(this._$AH!==d&&this._$AR(),this._$AH=d):i!==this._$AH&&i!==U&&this._(i):i._$litType$!==void 0?this.$(i):i.nodeType!==void 0?this.T(i):Ut(i)?this.k(i):this._(i)}O(i){return this._$AA.parentNode.insertBefore(i,this._$AB)}T(i){this._$AH!==i&&(this._$AR(),this._$AH=this.O(i))}_(i){this._$AH!==d&&X(this._$AH)?this._$AA.nextSibling.data=i:this.T(F.createTextNode(i)),this._$AH=i}$(i){let{values:t,_$litType$:e}=i,s=typeof e=="number"?this._$AC(i):(e.el===void 0&&(e.el=Z.createElement(zt(e.h,e.h[0]),this.options)),e);if(this._$AH?._$AD===s)this._$AH.p(t);else{let n=new st(s,this),o=n.u(this.options);n.p(t),this.T(o),this._$AH=n}}_$AC(i){let t=Ft.get(i.strings);return t===void 0&&Ft.set(i.strings,t=new Z(i)),t}k(i){$t(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,e,s=0;for(let n of i)s===t.length?t.push(e=new r(this.O(Y()),this.O(Y()),this,this.options)):e=t[s],e._$AI(n),s++;s<t.length&&(this._$AR(e&&e._$AB.nextSibling,s),t.length=s)}_$AR(i=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);i!==this._$AB;){let e=Mt(i).nextSibling;Mt(i).remove(),i=e}}setConnected(i){this._$AM===void 0&&(this._$Cv=i,this._$AP?.(i))}},z=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(i,t,e,s,n){this.type=1,this._$AH=d,this._$AN=void 0,this.element=i,this.name=t,this._$AM=s,this.options=n,e.length>2||e[0]!==""||e[1]!==""?(this._$AH=Array(e.length-1).fill(new String),this.strings=e):this._$AH=d}_$AI(i,t=this,e,s){let n=this.strings,o=!1;if(n===void 0)i=D(this,i,t,0),o=!X(i)||i!==this._$AH&&i!==U,o&&(this._$AH=i);else{let l=i,a,c;for(i=n[0],a=0;a<n.length-1;a++)c=D(this,l[e+a],t,a),c===U&&(c=this._$AH[a]),o||=!X(c)||c!==this._$AH[a],c===d?i=d:i!==d&&(i+=(c??"")+n[a+1]),this._$AH[a]=c}o&&!s&&this.j(i)}j(i){i===d?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,i??"")}},nt=class extends z{constructor(){super(...arguments),this.type=3}j(i){this.element[this.name]=i===d?void 0:i}},ot=class extends z{constructor(){super(...arguments),this.type=4}j(i){this.element.toggleAttribute(this.name,!!i&&i!==d)}},rt=class extends z{constructor(i,t,e,s,n){super(i,t,e,s,n),this.type=5}_$AI(i,t=this){if((i=D(this,i,t,0)??d)===U)return;let e=this._$AH,s=i===d&&e!==d||i.capture!==e.capture||i.once!==e.once||i.passive!==e.passive,n=i!==d&&(e===d||s);s&&this.element.removeEventListener(this.name,this,e),n&&this.element.addEventListener(this.name,this,i),this._$AH=i}handleEvent(i){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,i):this._$AH.handleEvent(i)}},at=class{constructor(i,t,e){this.element=i,this.type=6,this._$AN=void 0,this._$AM=t,this.options=e}get _$AU(){return this._$AM._$AU}_$AI(i){D(this,i)}},Lt={M:vt,P:T,A:yt,C:1,L:jt,R:st,D:Ut,V:D,I:j,H:z,N:ot,U:rt,B:nt,F:at},be=bt.litHtmlPolyfillSupport;be?.(Z,j),(bt.litHtmlVersions??=[]).push("3.3.3");var Bt=(r,i,t)=>{let e=t?.renderBefore??i,s=e._$litPart$;if(s===void 0){let n=t?.renderBefore??null;e._$litPart$=s=new j(i.insertBefore(Y(),n),n,void 0,t??{})}return s._$AI(r),s};var wt=globalThis,P=class extends C{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let i=super.createRenderRoot();return this.renderOptions.renderBefore??=i.firstChild,i}update(i){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(i),this._$Do=Bt(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return U}};P._$litElement$=!0,P.finalized=!0,wt.litElementHydrateSupport?.({LitElement:P});var ve=wt.litElementPolyfillSupport;ve?.({LitElement:P});(wt.litElementVersions??=[]).push("4.2.2");var ye={attribute:!0,type:String,converter:K,reflect:!1,hasChanged:et},$e=(r=ye,i,t)=>{let{kind:e,metadata:s}=t,n=globalThis.litPropertyMetadata.get(s);if(n===void 0&&globalThis.litPropertyMetadata.set(s,n=new Map),e==="setter"&&((r=Object.create(r)).wrapped=!0),n.set(t.name,r),e==="accessor"){let{name:o}=t;return{set(l){let a=i.get.call(this);i.set.call(this,l),this.requestUpdate(o,a,r,!0,l)},init(l){return l!==void 0&&this.C(o,void 0,r,l),l}}}if(e==="setter"){let{name:o}=t;return function(l){let a=this[o];i.call(this,l),this.requestUpdate(o,a,r,!0,l)}}throw Error("Unsupported decorator location: "+e)};function k(r){return(i,t)=>typeof t=="object"?$e(r,i,t):((e,s,n)=>{let o=s.hasOwnProperty(n);return s.constructor.createProperty(n,e),o?Object.getOwnPropertyDescriptor(s,n):void 0})(r,i,t)}function b(r){return k({...r,state:!0,attribute:!1})}var ht=class{constructor(i){this.hass=i}send(i,t={}){return this.hass().connection.sendMessagePromise({type:`lightstage/${i}`,...t})}home(){return this.send("home")}run(i,t={}){return this.send("run",{operation:i,data:t})}status(){return this.run("status")}preview(i){return this.send("preview",{scene:i})}async sceneText(i){return(await this.send("scene_text",{scene_id:i})).text}setPlan(i,t){return this.send("set_plan",{floor:i,...t})}async planImage(i,t){let e=await this.hass().fetchWithAuth(`/api/lightstage/plan/${i}?v=${t}`);if(!e.ok)throw{code:"refused",message:"The plan image could not be loaded."};return e.blob()}async uploadPlan(i,t){let e=new FormData;e.append("file",t);let s=await this.hass().fetchWithAuth(`/api/lightstage/plan/${i}`,{method:"POST",body:e});if(s.ok)return;let n=`The picture was not taken (${s.status}).`;s.status===413&&(n="That picture is too big. The limit is 12 MB.");try{n=(await s.json()).message??n}catch{}throw{code:"refused",message:n}}async readVideo(i){let t=new FormData;t.append("file",i);let e=await this.hass().fetchWithAuth("/api/lightstage/camera",{method:"POST",body:t});if(e.ok)return await e.json();let s=`The video was not read (${e.status}).`;e.status===413&&(s="That video is too big. Film only the pattern.");try{s=(await e.json()).message??s}catch{}throw{code:"refused",message:s}}async removePlan(i){await this.hass().fetchWithAuth(`/api/lightstage/plan/${i}`,{method:"DELETE"})}subscribe(i){return this.hass().connection.subscribeMessage(t=>i(t.changed),{type:"lightstage/subscribe"})}};function A(r){let i=r;return i&&typeof i.message=="string"?i.message:String(r)}var Wt=r=>(...i)=>({_$litDirective$:r,values:i}),ct=class{constructor(i){}get _$AU(){return this._$AM._$AU}_$AT(i,t,e){this._$Ct=i,this._$AM=t,this._$Ci=e}_$AS(i,t){return this.update(i,t)}update(i,t){return this.render(...t)}};var{I:Ci}=Lt;var xe={},qt=(r,i=xe)=>r._$AH=i;var kt=Wt(class extends ct{constructor(){super(...arguments),this.key=d}render(r,i){return this.key=r,i}update(r,[i,t]){return i!==this.key&&(qt(r),this.key=i),t}});function Vt(r,i,t=[]){let e=[],s=[],n=a=>{a&&a.length>=2&&(e.push(a[0]),s.push(a[1]))};for(let a of r?.rooms??[])(a.outline??[]).forEach(n);for(let a of r?.anchors??[])n(a.at);for(let a of r?.fixtures??[])(a.path??[]).forEach(n);for(let a of i)n(a.at);if(t.forEach(n),!e.length)return{x:-2,y:-2,w:4,h:4};let o=Math.min(...e)-.7,l=Math.min(...s)-.7;return{x:o,y:l,w:Math.max(...e)+.7-o,h:Math.max(...s)+.7-l}}function dt(r,i,t,e){let s=Math.max(e.w,e.h)*4,n=Math.min(Math.max(r.w/t,1),s),o=n/r.w;return{x:i.x-(i.x-r.x)*o,y:i.y-(i.y-r.y)*o,w:n,h:r.h*o}}function Kt(r,i,t){return{...r,x:r.x-i,y:r.y-t}}function R(r,i,t,e){let s=Math.max(r.w/i.width,r.h/i.height),n=(i.width*s-r.w)/2,o=(i.height*s-r.h)/2;return{x:r.x-n+(t-i.left)*s,y:r.y-o+(e-i.top)*s,metresPerPixel:s}}function Gt(r){let i=`${r.fixture}/`;if(!r.label.startsWith(i))return null;let t=r.label.slice(i.length);return t.length<=3?t:null}function we(r){return"#"+r.slice(0,3).map(i=>Math.round(Math.min(255,Math.max(0,i))).toString(16).padStart(2,"0")).join("")}function Yt(r,i){if(!r.entity)return{fill:null,glow:0,text:"no bulb yet"};if(!i)return{fill:null,glow:0,text:"not in Home Assistant",faded:!0};if(i.state==="unavailable"||i.state==="unknown")return{fill:null,glow:0,text:"not answering",faded:!0};if(i.state!=="on")return{fill:null,glow:0,text:"off"};let t=typeof i.attributes.brightness=="number"?i.attributes.brightness:255,e=Array.isArray(i.attributes.rgb_color)?i.attributes.rgb_color:[255,214,140],s=Math.max(1,Math.round(t/255*100));return{fill:we(e),glow:.25+.75*(t/255),text:`on, ${s}%`}}function Xt(r){let i=parseInt(r.slice(1),16),t=i>>16&255,e=i>>8&255,s=i&255;return .299*t+.587*e+.114*s>140?"#111111":"#ffffff"}function ke(r){let i=r.length||1;return{x:r.reduce((t,e)=>t+e[0],0)/i,y:r.reduce((t,e)=>t+e[1],0)/i}}function Zt(r,i){let t=r.map(l=>l[1]),e=Math.min(...t),s=e+Math.min(i,(Math.max(...t)-e)/2),n=[];for(let l=0,a=r.length-1;l<r.length;a=l++){let[c,u]=r[l],[p,y]=r[a];u>s!=y>s&&n.push((p-c)*(s-u)/(y-u)+c)}n.sort((l,a)=>l-a);let o;for(let l=0;l+1<n.length;l+=2)(!o||n[l+1]-n[l]>o[1]-o[0])&&(o=[n[l],n[l+1]]);return{x:o?(o[0]+o[1])/2:ke(r).x,y:s}}function Jt(r,i){let t=r[i],e=r[(i+1)%r.length],s=[S((t[0]+e[0])/2),S((t[1]+e[1])/2)];return[...r.slice(0,i+1),s,...r.slice(i+1)]}function Qt(r,i){return r.length<=3?r:r.filter((t,e)=>e!==i)}function S(r){return Math.round(r*100)/100}function L(r,i,t){return[S(r[0]+i),S(r[1]+t),...r.slice(2)]}function _e(r,i,t){let e=!1;for(let s=0,n=t.length-1;s<t.length;n=s++){let[o,l]=t[s],[a,c]=t[n];l>i!=c>i&&r<(a-o)*(i-l)/(c-l)+o&&(e=!e)}return e}function ut(r,i,t){return(r?.rooms??[]).find(e=>e.outline&&_e(i,t,e.outline))?.id}function _t(r){return r.normalize("NFKD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"")}function At(r,i,t,e){let s,n=e;for(let a of t){let c=Math.hypot(a[0]-r.x,a[1]-r.y);c<=n&&(n=c,s=a)}if(s)return[s[0],s[1]];let{x:o,y:l}=r;return i&&(Math.abs(o-i[0])<=e&&(o=i[0]),Math.abs(l-i[1])<=e&&(l=i[1])),[S(o),S(l)]}function te(r,i,t,e){let s=Math.hypot(t[0]-i[0],t[1]-i[1]);if(!(s>0)||!(e>0))return r;let n=e/s;return{x:i[0]-(i[0]-r.x)*n,y:i[1]-(i[1]-r.y)*n,metres_per_pixel:r.metres_per_pixel*n}}var g=100,Ae=["light","anchor","fixture","vertex","edge","room","picture"],Se=["room","edge"],ee=.11,Ee=.17,x=class extends P{constructor(){super(...arguments);this.spots=[];this.looks=new Map;this.selected=null;this.selectedAnchor=null;this.editable=!1;this.movePicture=!1;this.selectedRoom=null;this.selectedCorner=null;this.sketch=[];this.pointing=!1;this.pointers=new Map;this.moved=0;this.down=null;this.size={width:600,height:400};this.u=1;this.r=ee*g;this.onDown=t=>{if(t.currentTarget.setPointerCapture(t.pointerId),this.pointers.size===0){this.moved=0,this.down=null;for(let e of t.composedPath()){if(!(e instanceof Element))continue;let s=Ae.find(n=>e.hasAttribute(`data-${n}`));if(s){this.down={kind:s,id:e.getAttribute(`data-${s}`)};break}}}this.pointers.set(t.pointerId,{x:t.clientX,y:t.clientY})};this.onMove=t=>{let e=this.pointers.get(t.pointerId);if(!e)return;let s=this.view??this.bounds,n=this.box(),o={x:t.clientX,y:t.clientY},l=R(s,n,0,0).metresPerPixel;if(this.pointers.size===1){let a=o.x-e.x,c=o.y-e.y;if(this.moved+=Math.abs(a)+Math.abs(c),!(this.moved<=6))if(this.editable&&!this.pointing&&this.down&&!Se.includes(this.down.kind)){let u=this.drag??{...this.down,dx:0,dy:0};this.drag={...u,dx:u.dx+a*l,dy:u.dy+c*l}}else this.view=Kt(s,a*l,c*l)}else if(this.pointers.size===2){let a=[...this.pointers.entries()].find(([p])=>p!==t.pointerId)[1],c=Math.hypot(e.x-a.x,e.y-a.y),u=Math.hypot(o.x-a.x,o.y-a.y);if(this.moved+=10,c>0&&u>0){let p=R(s,n,(o.x+a.x)/2,(o.y+a.y)/2);this.view=dt(s,p,u/c,this.bounds)}}this.pointers.set(t.pointerId,o)};this.onUp=t=>{if(!this.pointers.delete(t.pointerId)||this.pointers.size>0)return;if(this.drag){if(t.type==="pointerup"){let n=R(this.view??this.bounds,this.box(),0,0).metresPerPixel;this.dispatchEvent(new CustomEvent("item-moved",{detail:{...this.drag,metresPerPixel:n}}))}else this.drag=void 0;return}if(this.moved>6||t.type!=="pointerup")return;if(this.pointing){let n=this.view??this.bounds,o=R(n,this.box(),t.clientX,t.clientY);this.dispatchEvent(new CustomEvent("plan-tapped",{detail:o}));return}if(this.down?.kind==="edge"||this.down?.kind==="vertex"){let n=this.down.kind==="edge"?"wall-tapped":"corner-selected";this.dispatchEvent(new CustomEvent(n,{detail:{index:Number(this.down.id)}}));return}if(this.down?.kind==="room"&&this.editable){this.dispatchEvent(new CustomEvent("room-selected",{detail:{id:this.down.id}}));return}if(this.down?.kind==="anchor"){this.dispatchEvent(new CustomEvent("anchor-selected",{detail:{id:this.down.id}}));return}let e=this.view??this.bounds,s=R(e,this.box(),t.clientX,t.clientY);this.dispatchEvent(new CustomEvent("spot-selected",{detail:{label:this.down?.kind==="light"?this.down.id:null,x:s.x,y:s.y}}))};this.onWheel=t=>{t.preventDefault();let e=this.view??this.bounds,s=R(e,this.box(),t.clientX,t.clientY);this.view=dt(e,s,Math.exp(-t.deltaY*.0015),this.bounds)};this.onKey=(t,e)=>{(t.key==="Enter"||t.key===" ")&&(t.preventDefault(),this.dispatchEvent(new CustomEvent("spot-selected",{detail:{label:e}})))}}connectedCallback(){super.connectedCallback(),this.observer=new ResizeObserver(t=>{let{width:e,height:s}=t[0].contentRect;e&&s&&(this.size={width:e,height:s})}),this.observer.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.observer?.disconnect()}get bounds(){let t=this.picture,e=t?[[t.x,t.y],[t.x+t.w,t.y+t.h]]:[];return Vt(this.floor,this.spots,e)}fit(){this.view=void 0}zoom(t){let e=this.view??this.bounds;this.view=dt(e,{x:e.x+e.w/2,y:e.y+e.h/2},t,this.bounds)}settle(){this.drag=void 0}willUpdate(t){(t.has("spots")||t.has("floor")||t.has("picture"))&&(this.drag=void 0),this.pointing&&!this.view&&this.floor?.id===this.shownFloor&&(this.view=this.bounds),this.floor?.id!==this.shownFloor&&(this.shownFloor=this.floor?.id,this.view=void 0)}box(){return this.renderRoot.querySelector("svg").getBoundingClientRect()}render(){let t=this.view??this.bounds,e=this.floor,s={left:0,top:0,...this.size};return this.u=R(t,s,0,0).metresPerPixel*g,this.r=Math.min(Math.max(ee*g,8*this.u),Ee*g),h`
      <svg
        class="${this.editable?"editable":""} ${this.pointing?"pointing":""}"
        style="--u:${this.u}"
        viewBox="${t.x*g} ${t.y*g} ${t.w*g} ${t.h*g}"
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label="Plan of floor ${e?.name??e?.id??""}"
        @pointerdown=${this.onDown}
        @pointermove=${this.onMove}
        @pointerup=${this.onUp}
        @pointercancel=${this.onUp}
        @wheel=${this.onWheel}
      >
        ${this.picture?_`<image
              class="picture ${this.movePicture?"movable":""}"
              data-picture="plan"
              href=${this.picture.href}
              x=${(this.picture.x+(this.drag?.kind==="picture"?this.drag.dx:0))*g}
              y=${(this.picture.y+(this.drag?.kind==="picture"?this.drag.dy:0))*g}
              width=${this.picture.w*g}
              height=${this.picture.h*g}
              opacity=${this.picture.opacity}
              preserveAspectRatio="none"
            />`:d}
        ${(e?.rooms??[]).map(n=>this.room(n))}
        ${(e?.fixtures??[]).map(n=>this.strip(n))}
        ${(e?.anchors??[]).map(n=>this.anchor(n))}
        ${this.spots.map(n=>this.halo(n))}
        ${this.spots.map(n=>this.spot(n))}
        ${this.fixtureNames()} ${this.corners()} ${this.sketched()}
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
    `}place(t){let e=this.drag,s=e&&(e.kind==="light"&&e.id===t.label||e.kind==="fixture"&&e.id===t.fixture);return{x:(t.at[0]+(s?e.dx:0))*g,y:(t.at[1]+(s?e.dy:0))*g}}anchor(t){let e=this.u,s=this.drag?.kind==="anchor"&&this.drag.id===t.id,n=(t.at[0]+(s?this.drag.dx:0))*g,o=(t.at[1]+(s?this.drag.dy:0))*g;return _`
      <g class="anchorgroup ${this.selectedAnchor===t.id?"selected":""}"
        data-anchor=${t.id}>
        <circle class="hit" cx=${n} cy=${o} r=${14*e} />
        <path class="anchor" d="M${n-6*e},${o}h${12*e}M${n},${o-6*e}v${12*e}" />
        <text class="anchorname" x=${n+9*e} y=${o+4*e}>${t.name??t.id}</text>
      </g>`}strip(t){if(t.shape!=="path"||!t.path)return d;let e=this.drag&&(this.drag.kind==="fixture"&&this.drag.id===t.id||this.drag.kind==="light"&&this.drag.id===t.id),s=e?this.drag.dx:0,n=e?this.drag.dy:0;return _`<polyline class="strip"
      points=${t.path.map(o=>`${(o[0]+s)*g},${(o[1]+n)*g}`).join(" ")} />`}outline(t){let e=t.outline??[],s=this.drag;return s?.kind!=="vertex"||t.id!==this.selectedRoom?e:e.map((n,o)=>String(o)===s.id?[n[0]+s.dx,n[1]+s.dy]:n)}room(t){let e=this.outline(t);if(!e.length)return d;let s=Zt(e,18*this.u/g),n=Math.min(...e.map(c=>c[1])),o=t.name??t.id,l=(o.length*7.6+14)*this.u,a=n*g+18*this.u;return _`
      <polygon
        class="room ${this.picture?"over":""} ${t.id===this.selectedRoom?"selected":""}"
        points=${e.map(c=>`${c[0]*g},${c[1]*g}`).join(" ")} />
      <g class="roomlabel" data-room=${t.id}>
        <rect class="hit" x=${s.x*g-l/2} y=${a-14*this.u} width=${l}
          height=${20*this.u} rx=${4*this.u} />
        <text class="roomname" x=${s.x*g} y=${a}>${o}</text>
      </g>`}corners(){let t=(this.floor?.rooms??[]).find(n=>n.id===this.selectedRoom);if(!t||!this.editable)return d;let e=this.outline(t),s=this.drag?[]:e.map((n,o)=>{let l=e[(o+1)%e.length],a=(n[0]+l[0])/2*g,c=(n[1]+l[1])/2*g;return Math.hypot(l[0]-n[0],l[1]-n[1])*g>56*this.u?_`<g class="wall" data-edge=${o}>
                <circle class="hit" cx=${a} cy=${c} r=${14*this.u} />
                <circle class="dot" cx=${a} cy=${c} r=${7*this.u} />
                <path d="M${a-3.5*this.u},${c}h${7*this.u}M${a},${c-3.5*this.u}v${7*this.u}" />
              </g>`:d});return _`${s}${e.map((n,o)=>_`<g class="corner ${o===this.selectedCorner?"selected":""}"
          data-vertex=${o}>
        <circle class="hit" cx=${n[0]*g} cy=${n[1]*g} r=${16*this.u} />
        <rect x=${n[0]*g-5*this.u} y=${n[1]*g-5*this.u}
          width=${10*this.u} height=${10*this.u} />
      </g>`)}`}sketched(){if(!this.sketch.length)return d;let t=this.sketch.map(e=>`${e[0]*g},${e[1]*g}`).join(" ");return _`
      <polyline class="sketch" points=${t} />
      ${this.sketch.map((e,s)=>_`<circle class="sketchpoint ${s===0?"first":""}"
          cx=${e[0]*g} cy=${e[1]*g} r=${(s===0?7:4.5)*this.u} />`)}`}halo(t){let e=this.looks.get(t.label);if(!e?.fill||e.glow<=0)return d;let s=this.place(t);return _`<circle class="halo" cx=${s.x} cy=${s.y}
      r=${this.r*(1.7+1.1*e.glow)} fill=${e.fill} />`}spot(t){let e=this.looks.get(t.label),{x:s,y:n}=this.place(t),o=Gt(t),l=["spot",t.entity?"":"waiting",t.estimated?"estimated":"",e?.fill?"lit":"",e?.faded?"faded":"",this.selected===t.label?"selected":""].join(" ");return _`
      <g class=${l} data-light=${t.label} tabindex="0" role="button"
        aria-label="${t.label}: ${e?.text??""}"
        @keydown=${a=>this.onKey(a,t.label)}>
        <circle class="hit" cx=${s} cy=${n}
          r=${Math.max(this.r,Math.min(18*this.u,.175*g))} />
        ${this.selected===t.label?_`<circle class="ring" cx=${s} cy=${n} r=${this.r+4*this.u} />`:d}
        <circle class="bulb" cx=${s} cy=${n} r=${this.r}
          style=${e?.fill?`fill:${e.fill}`:""} />
        ${o?_`<text class="number" x=${s} y=${n+this.r*.4}
                style="font-size:${this.r*1.15}px;${e?.fill?`fill:${Xt(e.fill)}`:""}">${o}</text>`:t.label!==t.fixture?_`<text class="label" x=${s} y=${n+this.r+13*this.u}>${t.label}</text>`:d}
      </g>`}fixtureNames(){let t=new Map;for(let e of this.spots)t.set(e.fixture,[...t.get(e.fixture)??[],e]);return[...t.entries()].map(([e,s])=>{let n=s.map(c=>this.place(c)),o=n.reduce((c,u)=>c+u.x,0)/n.length,l=Math.max(...n.map(c=>c.y))+this.r+13*this.u,a=(e.length*6.4+12)*this.u;return _`<g class="fixturename" data-fixture=${e}>
        <rect class="hit" x=${o-a/2} y=${l-13*this.u} width=${a}
          height=${19*this.u} rx=${4*this.u} />
        <text class="label" x=${o} y=${l}>${e}</text>
      </g>`})}};x.styles=q`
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
    .picture {
      pointer-events: none;
    }
    .picture.movable {
      pointer-events: all;
      cursor: move;
    }
    .room.over {
      fill-opacity: 0.25;
    }
    .room.selected {
      stroke: var(--primary-color, #03a9f4);
      stroke-opacity: 1;
      stroke-width: 3;
    }
    .roomlabel .hit,
    .fixturename .hit {
      pointer-events: none;
    }
    .editable .roomlabel {
      cursor: pointer;
    }
    .editable .roomlabel .hit {
      pointer-events: all;
    }
    .corner {
      cursor: move;
    }
    .corner rect:not(.hit) {
      fill: var(--card-background-color, #fff);
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 2;
      vector-effect: non-scaling-stroke;
    }
    .corner.selected rect:not(.hit) {
      fill: var(--primary-color, #03a9f4);
    }
    .wall {
      cursor: copy;
    }
    .wall .dot {
      fill: var(--card-background-color, #fff);
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
    }
    .wall path {
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
      pointer-events: none;
    }
    .sketch {
      fill: none;
      stroke: var(--primary-color, #03a9f4);
      stroke-width: 2.5;
      stroke-dasharray: 6 4;
      vector-effect: non-scaling-stroke;
    }
    .sketchpoint {
      fill: var(--primary-color, #03a9f4);
      stroke: var(--card-background-color, #fff);
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
      pointer-events: none;
    }
    .pointing {
      cursor: crosshair;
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
  `,m([k({attribute:!1})],x.prototype,"floor",2),m([k({attribute:!1})],x.prototype,"spots",2),m([k({attribute:!1})],x.prototype,"looks",2),m([k()],x.prototype,"selected",2),m([k()],x.prototype,"selectedAnchor",2),m([k({type:Boolean})],x.prototype,"editable",2),m([k({attribute:!1})],x.prototype,"picture",2),m([k({type:Boolean})],x.prototype,"movePicture",2),m([k()],x.prototype,"selectedRoom",2),m([k({attribute:!1})],x.prototype,"selectedCorner",2),m([k({attribute:!1})],x.prototype,"sketch",2),m([k({type:Boolean})],x.prototype,"pointing",2),m([b()],x.prototype,"view",2),m([b()],x.prototype,"drag",2),m([b()],x.prototype,"size",2);customElements.get("ls-plan")||customElements.define("ls-plan",x);function ie(r,i,t){let e={};for(let[s,n]of Object.entries(r))s!==i&&n!==t&&(e[s]=n);return t&&(e[i]=t),e}function pt(r,i,t){let e=t?r.indexOf(t)+1:0;for(let s=0;s<r.length;s++){let n=r[(e+s)%r.length];if(!(n in i))return n}return null}function se(r,i){let t=new Set(Object.values(i));return r.map(e=>e.label in i?i[e.label]:e.entity&&!t.has(e.entity)?e.entity:null)}function ne(r){let i=[...r].sort((e,s)=>e.y-s.y),t=[];for(let e=0;e<i.length;){let s=e;for(;s<i.length&&i[s].y-i[e].y<.1;)s++;t.push(...i.slice(e,s).sort((n,o)=>n.x-o.x)),e=s}return t.map((e,s)=>({entity:e.entity,colour:String(s+1),fill:`hsl(${Math.round(s*137.5%360)} 85% 55%)`,x:e.x,y:e.y}))}var Pe=["task","general","ambient","accent","decorative"],Ce=["ceiling","wall","table","floor","strip"],Te=["omni","down","up","aimed"],Me=30,Re=12*1024*1024,oe=12,Ie=`version: 1
name: New scene
level: 40%
layers:
  - where: all
    colour: warm_white
`,Ne=1200,v=class extends P{constructor(){super(...arguments);this.narrow=!1;this.selected=null;this.sceneId=null;this.editing=!1;this.text="";this.step=0;this.running=!1;this.busy=!1;this.editing_layout=!1;this.selectedAnchor=null;this.adding=null;this.naming=null;this.drawing=null;this.selectedRoom=null;this.corner=null;this.matching=null;this.filming=null;this.pictureCard=!1;this.movePicture=!1;this.newFloors=[];this.pictures={};this.undo=[];this.unplaced=[];this.lastOwnEdit=0;this.api=new ht(()=>this._hass);this.started=!1;this.onVisible=()=>{document.visibilityState==="visible"&&this.started&&this.load()};this.toggleMenu=()=>{this.dispatchEvent(new Event("hass-toggle-menu",{bubbles:!0,composed:!0}))}}set hass(t){let e=this._hass;this._hass=t,this.started||(this.started=!0,this.start()),(!e||this.lightsChanged(e,t))&&this.requestUpdate()}get hass(){return this._hass}lightsChanged(t,e){for(let s of this.home?.spots??[])if(s.entity&&t.states[s.entity]!==e.states[s.entity])return!0;return!1}async start(){await this.load();try{this.unsubscribe=await this.api.subscribe(t=>this.heard(t))}catch(t){this.problem=A(t)}}connectedCallback(){super.connectedCallback(),document.addEventListener("visibilitychange",this.onVisible)}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("visibilitychange",this.onVisible),this.unsubscribe?.(),this.unsubscribe=void 0,this.started=!1,window.clearInterval(this.runTimer)}async load(){try{this.home=await this.api.home(),this.problem=void 0,this.newFloors=this.newFloors.filter(e=>!this.home.layout.floors.some(s=>s.id===e));let t=this.floorIds;(!this.floorId||!t.includes(this.floorId))&&(this.floorId=t[0]),this.loadPicture(),this.selected&&!this.home.spots.some(e=>e.label===this.selected)&&(this.selected=null)}catch(t){this.problem=A(t)}}heard(t){if(t==="player"){this.api.status().then(e=>{this.home&&(this.home={...this.home,status:e})});return}t==="layout"&&performance.now()-this.lastOwnEdit>2e3&&(this.undo=[]),window.clearTimeout(this.reloadTimer),this.reloadTimer=window.setTimeout(async()=>{await this.load(),t==="layout"&&this.editing_layout&&this.loadUnplaced(),this.sceneId&&!this.home?.scenes.some(e=>e.scene_id===this.sceneId)?this.closeScene():this.sceneId!==null&&this.refreshPreview()},60)}say(t,e=!1){this.toast={text:t,bad:e},window.clearTimeout(this.toastTimer),e||(this.toastTimer=window.setTimeout(()=>this.toast=void 0,5e3))}async openScene(t){if(this.sceneId===t&&!this.editing){this.closeScene();return}this.stopRunning(),this.sceneId=t,this.editing=!1,this.step=0,this.preview=void 0,this.previewProblem=void 0;try{this.text=await this.api.sceneText(t)}catch(e){this.say(A(e),!0)}await this.refreshPreview()}newScene(){this.stopRunning(),this.sceneId="",this.editing=!0,this.text=Ie,this.step=0,this.refreshPreview()}closeScene(){this.stopRunning(),this.sceneId=null,this.editing=!1,this.preview=void 0,this.previewProblem=void 0}get sceneToSend(){return this.editing||this.sceneId===""?this.text:this.sceneId??""}async refreshPreview(){let t=this.sceneToSend;try{let e=await this.api.preview(t);if(t!==this.sceneToSend)return;this.preview=e,this.previewProblem=void 0,this.step>=e.steps.length&&(this.step=0)}catch(e){if(t!==this.sceneToSend)return;this.preview=void 0,this.previewProblem=A(e),this.stopRunning()}}onType(t){this.text=t.target.value,window.clearTimeout(this.typingTimer),this.typingTimer=window.setTimeout(()=>{this.refreshPreview()},450)}toStep(t){let e=this.preview?.steps.length??0;e&&(this.step=(t%e+e)%e)}toggleRunning(){if(this.running){this.stopRunning();return}this.running=!0,this.runTimer=window.setInterval(()=>this.toStep(this.step+1),Ne)}stopRunning(){this.running=!1,window.clearInterval(this.runTimer)}async act(t){this.busy=!0;try{await t()}catch(e){this.say(A(e),!0)}finally{this.busy=!1}}play(){return this.act(async()=>{let e=(await this.api.run("play_scene",{scene:this.sceneToSend})).not_as_asked?.length??0;this.say(e?`Playing, but ${e} light${e===1?" did":"s did"} not answer.`:`Playing ${this.preview?.report.name??"the scene"} on the lights.`,e>0)})}stop(t){return this.act(async()=>{let s=(await this.api.run("stop",{restore:t})).restored?.length??0;this.say(t?`Stopped. ${s} light${s===1?"":"s"} put back as ${s===1?"it was":"they were"}.`:"Stopped. The lights are left as they are.")})}save(){return this.act(async()=>{let t={scene:this.text};this.sceneId&&(t.scene_id=this.sceneId);let e=await this.api.run("save_scene",t);this.sceneId=e.scene_id,this.editing=!1,this.say("Saved. It is now a scene anyone in the home can turn on.")})}deleteScene(){let t=this.sceneId;return!t||!window.confirm(`Delete the scene "${this.preview?.report.name??t}"?`)?Promise.resolve():this.act(async()=>{await this.api.run("delete_scene",{scene_id:t}),this.closeScene(),this.say("Deleted.")})}async cancelEdit(){if(this.sceneId===""){this.closeScene();return}this.editing=!1,this.sceneId&&(this.text=await this.api.sceneText(this.sceneId),await this.refreshPreview())}get plan(){return this.renderRoot.querySelector("ls-plan")}fixture(t){for(let e of this.home?.layout.floors??[]){let s=(e.fixtures??[]).find(n=>n.id===t);if(s)return s}}async loadUnplaced(){try{this.unplaced=(await this.api.run("unplaced_lights")).lights}catch{this.unplaced=[]}}get floorIds(){return[...new Set([...(this.home?.layout.floors??[]).map(t=>t.id),...Object.keys(this.home?.plans??{}),...this.newFloors])]}get floorInLayout(){return!!this.home?.layout.floors.some(t=>t.id===this.floorId)}showFloor(t){this.floorId=t,this.selected=null,this.selectedAnchor=null,this.selectedRoom=null,this.drawing=null,this.adding=null,this.loadPicture()}async loadPicture(){let t=this.floorId,e=t?this.home?.plans[t]:void 0;if(!t||!e)return;let s=`${e.version}.${e.kind}`;if(this.pictures[t]?.key!==s)try{let n=await this.api.planImage(t,e.version),o=await createImageBitmap(n),l=this.pictures[t];l&&URL.revokeObjectURL(l.href),this.pictures={...this.pictures,[t]:{key:s,href:URL.createObjectURL(n),w:o.width,h:o.height}},o.close()}catch(n){this.say(A(n),!0)}}get picture(){let t=this.floorId?this.home?.plans[this.floorId]:void 0,e=this.floorId?this.pictures[this.floorId]:void 0;if(!(!t||!e))return{href:e.href,x:t.x,y:t.y,w:e.w*t.metres_per_pixel,h:e.h*t.metres_per_pixel,opacity:t.opacity}}async plan_(t){this.busy=!0;try{await t()}catch(e){this.say(A(e),!0),this.plan?.settle()}finally{this.busy=!1,await this.load()}}onPictureChosen(t){let e=t.target,s=e.files?.[0];if(e.value="",!s||!this.floorId)return;if(s.size>Re){this.say("That picture is too big. The limit is 12 MB.",!0);return}let n=this.floorId;this.plan_(()=>this.api.uploadPlan(n,s))}onLayoutChosen(t){let e=t.target,s=e.files?.[0];if(e.value="",!!s){if(s.size>2*1024*1024){this.say("That file is too big to be a layout.",!0);return}s.text().then(async n=>{await this.change(async()=>{await this.api.run("set_layout",{layout:n,keep_other_floors:!0})})&&(this.editing_layout=!0,this.loadUnplaced(),this.say("The layout file was brought in. Undo takes it back."))})}}layoutFile(t){return h`<label class="file">
      <span class="button">${t}</span>
      <input type="file" accept=".yaml,.yml,.json,text/yaml,application/json" @change=${this.onLayoutChosen} />
    </label>`}removePicture(){let t=this.floorId;!t||!window.confirm("Remove this floor's plan image? The rooms and lights stay.")||(this.movePicture=!1,this.plan_(()=>this.api.removePlan(t)))}startDrawing(t){this.drawing={kind:t,points:[]},this.adding=null,this.naming=null,this.selected=null,this.selectedAnchor=null,this.selectedRoom=null,this.movePicture=!1}onPointTapped(t){let e=this.drawing;if(!e)return;let{x:s,y:n,metresPerPixel:o}=t.detail,l=oe*o;if(e.kind==="scale"){let y=[...e.points,[s,n]];this.drawing={kind:"scale",points:y},y.length===2&&(this.naming={kind:"scale"});return}let a=e.points[0];if(e.points.length>=3&&Math.hypot(s-a[0],n-a[1])<=l*1.3){this.naming={kind:"room"};return}let u=(this.home.layout.floors.find(y=>y.id===this.floorId)?.rooms??[]).flatMap(y=>y.outline??[]),p=e.points[e.points.length-1];this.drawing={kind:"room",points:[...e.points,At({x:s,y:n},p,u,l)]}}async saveRoom(t,e){t.preventDefault();let s=new FormData(t.target),n=p=>String(s.get(p)??"").trim(),o=this.home.layout.floors.flatMap(p=>p.rooms??[]).find(p=>p.id===e);if(!o)return;let l={},a=[];n("name")!==(o.name??"")&&(n("name")?l.name=n("name"):a.push("name")),n("area")!==(o.area??"")&&(n("area")?l.area=n("area"):a.push("area"));let c=Number(n("height"));if(n("height")&&Number.isFinite(c)&&c!==o.height&&(l.height=c),!Object.keys(l).length&&!a.length){this.say("Nothing was changed.");return}await this.change(async()=>{await this.api.run("set_room",{room:e,...l,...a.length?{clear:a}:{}})})&&this.say("Saved.")}reshape(t,e){let s=this.home.layout.floors.flatMap(o=>o.rooms??[]).find(o=>o.id===this.selectedRoom);if(!s?.outline)return;let n=e?Jt(s.outline,t):Qt(s.outline,t);this.change(async()=>{await this.api.run("set_room",{room:s.id,outline:n})}).then(o=>{o&&(this.corner=e?{room:s.id,index:t+1}:null)})}removeRoom(t){window.confirm(`Remove the room ${t}?`)&&this.change(async()=>{await this.api.run("remove",{kind:"room",id:t}),this.selectedRoom=null})}toggleEditing(){this.editing_layout=!this.editing_layout,this.adding=null,this.naming=null,this.selectedAnchor=null,this.selectedRoom=null,this.drawing=null,this.pictureCard=!1,this.movePicture=!1,this.matching&&this.cancelMatch(),this.filming&&this.cancelFilming(),this.editing_layout&&this.loadUnplaced()}async change(t){let e=structuredClone(this.home.layout);this.busy=!0,this.lastOwnEdit=performance.now();try{return await t(),this.undo=[...this.undo.slice(-(Me-1)),e],!0}catch(s){return this.say(A(s),!0),this.plan?.settle(),!1}finally{this.lastOwnEdit=performance.now(),this.busy=!1,await this.load()}}async undoLast(){let t=this.undo[this.undo.length-1];if(t){this.busy=!0,this.lastOwnEdit=performance.now();try{await this.api.run("set_layout",{layout:t}),this.undo=this.undo.slice(0,-1)}catch(e){this.say(A(e),!0)}finally{this.lastOwnEdit=performance.now(),this.busy=!1,await this.load()}}}onMoved(t){let{kind:e,id:s,dx:n,dy:o,metresPerPixel:l}=t.detail,a=this.home.layout.floors.find(c=>c.id===this.floorId);if(e==="picture"){let c=this.home.plans[this.floorId??""];if(!c)return;this.plan_(()=>this.api.setPlan(this.floorId,{x:c.x+n,y:c.y+o}));return}if(e==="vertex"){let c=(a?.rooms??[]).find(w=>w.id===this.selectedRoom),u=Number(s);if(!c?.outline?.[u])return;let p=(a?.rooms??[]).filter(w=>w.id!==c.id).flatMap(w=>w.outline??[]),y=At({x:c.outline[u][0]+n,y:c.outline[u][1]+o},void 0,p,oe*l),f=c.outline.map((w,I)=>I===u?y:w);this.change(async()=>{await this.api.run("set_room",{room:c.id,outline:f})});return}this.change(async()=>{if(e==="anchor"){let $=(a?.anchors??[]).find(B=>B.id===s);if(!$)return;let N=L($.at,n,o),M={anchor:s,at:N},E=ut(a,N[0],N[1]);E&&(M.room=E),await this.api.run("set_anchor",M);return}let c=this.home.spots.find($=>$.label===s),u=e==="fixture"?s:c?.fixture,p=u?this.fixture(u):void 0;if(!p)return;let y=e==="fixture"||p.shape==="path";if(!y){let $=this.home.spots.filter(E=>E.fixture===p.id),N=(p.lights??[])[$.findIndex(E=>E.label===s)],M=L(N?.at??c.at,n,o);await this.api.run("set_light",{label:s,at:M})}let f={fixture:p.id};y&&p.path&&(f.path=p.path.map($=>L($,n,o))),y&&p.lights&&(f.lights=p.lights.map($=>$.at?{...$,at:L($.at,n,o)}:$));let I=(y?f.lights?.map($=>$.at??[])??f.path??[]:this.home.spots.filter($=>$.fixture===p.id).map($=>$.label===s?L($.at,n,o):$.at)).filter($=>$.length>=2);if(I.length){let $=I.reduce((E,B)=>E+B[0],0)/I.length,N=I.reduce((E,B)=>E+B[1],0)/I.length,M=ut(a,$,N);M&&M!==p.room&&(f.room=M)}Object.keys(f).length>1&&await this.api.run("set_fixture",f)})}onPlanTap(t){let{label:e,x:s,y:n}=t.detail;if(this.selectedAnchor=null,this.matching){this.onMatchTap(e);return}if(this.adding&&e===null){let o=this.adding;this.adding=null,o.kind==="spot"?this.change(async()=>{await this.api.run("set_light",{fixture:o.fixture,at:[S(s),S(n)],estimated:!0})}):this.naming={kind:o.kind,x:S(s),y:S(n)};return}this.selected=e}fixtureSpots(t){return this.home.spots.filter(e=>e.fixture===t)}bulbName(t){return this._hass?.states[t]?.attributes.friendly_name??t}async showColours(t,e,s){this.busy=!0;try{let n=await this.api.run("identify",e?{entities:e}:{fixture:t}),o=this.fixtureSpots(t).map(a=>a.label),l=this.matching?.fixture===t?this.matching:null;this.selected=null,this.adding=null,this.matching={fixture:t,colours:n.colours,picks:s??{},current:pt(o,s??{},null),later:n.not_shown_yet,whiteOnly:[...new Set([...l?.whiteOnly??[],...n.white_only])],blinked:null,silent:n.did_not_answer}}catch(n){this.say(A(n),!0)}finally{this.busy=!1}}onMatchTap(t){let e=this.matching;if(!(!e||!t)){if(e.blinked){let s=e.blinked;this.change(async()=>{await this.api.run("set_light",{label:t,entity:s})}).then(n=>{if(!n||!this.matching)return;let o=this.matching.whiteOnly.filter(l=>l!==s);this.matching={...this.matching,blinked:null,whiteOnly:o},this.say(`${this.bulbName(s)} is at ${t}.`)});return}this.fixtureSpots(e.fixture).some(s=>s.label===t)&&(this.matching={...e,current:t})}}pick(t){let e=this.matching;if(!e?.current)return;let s=ie(e.picks,e.current,t),n=this.fixtureSpots(e.fixture).map(o=>o.label);this.matching={...e,picks:s,current:t?pt(n,s,e.current)??e.current:e.current}}async saveMatch(){let t=this.matching;if(!t)return;let e=se(this.fixtureSpots(t.fixture),t.picks);if(await this.change(async()=>{await this.api.run("match_bulbs",{fixture:t.fixture,entities:e})})){if(t.later.length){this.say(`Saved. ${t.later.length} more to go.`),await this.showColours(t.fixture,t.later);return}this.say("Saved. The lights are back as they were."),this.matching=t.whiteOnly.length?{...t,colours:[],picks:{},current:null,later:[]}:null}}async playPattern(t){this.busy=!0;try{let e=await this.api.run("camera_pattern",{fixture:t,delay:10});this.selected=null,this.adding=null,this.filming={fixture:t,stage:"playing",startsIn:e.starts_in,seconds:e.seconds}}catch(e){this.say(A(e),!0)}finally{this.busy=!1}}onVideoChosen(t){let e=t.target,s=e.files?.[0];e.value="";let n=this.filming;!s||!n||(this.filming={...n,stage:"reading"},this.api.readVideo(s).then(o=>{let l=ne(o.seen),a=this.fixtureSpots(n.fixture).map(c=>c.label);this.filming=null,this.matching={fixture:n.fixture,colours:l,picks:{},current:pt(a,{},null),later:[],whiteOnly:o.missing,blinked:null,silent:[],picture:o.picture,dots:l};for(let c of o.notes)this.say(c)},o=>{this.filming={...n,stage:"playing"},this.say(A(o),!0)}))}async cancelFilming(){let t=this.filming?.stage==="playing"&&this.home?.status.playing;if(this.filming=null,!!t)try{await this.api.run("stop")}catch(e){this.say(A(e),!0)}}filmCard(){let t=this.filming,e=this.fixtureSpots(t.fixture).length;return h`<div class="card editcard">
      <div class="row">
        <h2>Film the lights: ${t.fixture}</h2>
        <button class="icon" aria-label="Cancel" @click=${this.cancelFilming}>×</button>
      </div>
      ${t.stage==="ready"?h`<p class="hint">
              The ${e>1?"bulbs":"bulb"} of this fixture will all flash together, then
              each go on and off in its own pattern, then go back as they were. A video of that
              tells them apart.
            </p>
            <p class="hint">
              Stand where the camera sees every bulb, and rest the phone on something. If your
              camera can lock its exposure, lock it. Press Start, then film until the lights are
              back as they were.
            </p>
            <div class="buttons">
              <button
                class="primary"
                ?disabled=${this.busy}
                @click=${()=>this.playPattern(t.fixture)}
              >
                Start the pattern
              </button>
            </div>`:t.stage==="playing"?h`<p>
                The pattern starts ${t.startsIn} seconds after you pressed Start and takes
                ${t.seconds} seconds. Film now, until the lights are back as they were.
              </p>
              <div class="buttons">
                <label class="file">
                  <span class="button primary">Film the lights</span>
                  <input type="file" accept="video/*" capture="environment" @change=${this.onVideoChosen} />
                </label>
                <label class="file">
                  <span class="button">Choose a video</span>
                  <input type="file" accept="video/*" @change=${this.onVideoChosen} />
                </label>
                <button ?disabled=${this.busy} @click=${()=>this.playPattern(t.fixture)}>
                  Play the pattern again
                </button>
              </div>
              <p class="hint">
                The video goes to your Home Assistant and nowhere else, and is deleted there as
                soon as it has been read.
              </p>`:h`<p>Reading the video. This can take a minute.</p>`}
    </div>`}async cancelMatch(){let t=!!this.matching?.colours.length&&!this.matching?.dots;if(this.matching=null,!!t)try{await this.api.run("stop")}catch(e){this.say(A(e),!0)}}async blink(t,e){this.busy=!0;try{await this.api.run("identify",{entities:[t],method:"blink"}),e&&this.matching&&(this.matching={...this.matching,blinked:t})}catch(s){this.say(A(s),!0)}finally{this.busy=!1}}async addNamed(t){t.preventDefault();let e=this.naming;if(!e)return;let s=String(new FormData(t.target).get("name")??"").trim();if(e.kind==="scale"){let u=Number(s.replace(",",".")),p=this.home.plans[this.floorId??""],y=this.drawing?.points??[];if(!p||y.length<2||!(u>0)){this.say("Give the length in metres, such as 3.5.",!0);return}let f=te(p,y[0],y[1],u);this.naming=null,this.drawing=null,await this.plan_(()=>this.api.setPlan(this.floorId,f)),this.plan?.fit();return}let n=_t(s);if(e.kind==="floor"){if(!n||this.floorIds.includes(n)){this.say(n?`There is already a floor called ${n}.`:"Give the floor a name.",!0);return}this.newFloors=[...this.newFloors,n],this.naming=null,this.editing_layout=!0,this.showFloor(n);return}if(e.kind==="room"){let u=this.drawing?.points??[],p=this.home.layout.floors.some(f=>(f.rooms??[]).some(w=>w.id===n));if(!n||p||u.length<3){this.say(n?`There is already a room called ${n}.`:"Give the room a name.",!0);return}await this.change(async()=>{let f={room:n,floor:this.floorId,outline:u};s!==n&&(f.name=s),await this.api.run("set_room",f)})&&(this.naming=null,this.drawing=null,this.selectedRoom=n);return}if(!n){this.say("Give it a name with at least one letter or digit.",!0);return}let o=this.home.layout.floors.find(u=>u.id===this.floorId),l=ut(o,e.x,e.y);if(e.kind==="light"?!!this.fixture(n):this.home.layout.floors.some(u=>(u.anchors??[]).some(p=>p.id===n))){this.say(`There is already ${e.kind==="light"?"a fixture":"an anchor"} called ${n}.`,!0);return}await this.change(async()=>{let u={floor:this.floorId};l&&(u.room=l),s!==n&&(u.name=s),e.kind==="light"?await this.api.run("set_fixture",{...u,fixture:n,lights:[{entity:null,at:[e.x,e.y],estimated:!0}]}):await this.api.run("set_anchor",{...u,anchor:n,at:[e.x,e.y],estimated:!0})})&&(this.naming=null,e.kind==="light"&&(this.selected=n))}async saveSpot(t,e){t.preventDefault();let s=new FormData(t.target),n=f=>String(s.get(f)??"").trim(),o=this.fixture(e.fixture);if(!o)return;let l=o.shape==="path",a=n("entity")||null,c={},u={},p=[];if(l)a!==e.entity&&(u.entity=a);else{a!==e.entity&&(c.entity=a),n("label")&&n("label")!==e.label&&(c.new_label=n("label"));let f=Number(n("height"));n("height")&&Number.isFinite(f)&&S(f)!==e.at[2]&&(c.at=[e.at[0],e.at[1],S(f)]);let w=s.get("estimated")==="on";w!==e.estimated&&(c.estimated=w)}for(let f of["role","mount","beam"])n(f)&&n(f)!==e[f]&&(u[f]=n(f));if(n("switch")!==(o.switch??"")&&(n("switch")?u.switch=_t(n("switch")):p.push("switch")),!Object.keys(c).length&&!Object.keys(u).length&&!p.length){this.say("Nothing was changed.");return}await this.change(async()=>{(Object.keys(u).length||p.length)&&await this.api.run("set_fixture",{fixture:o.id,...u,...p.length?{clear:p}:{}}),Object.keys(c).length&&await this.api.run("set_light",{label:e.label,...c})})&&(typeof c.new_label=="string"&&(this.selected=c.new_label),this.say("Saved."))}removeSpot(t){let e=this.fixture(t.fixture),s=!e?.lights||e.lights.length<=1;window.confirm(`Remove ${t.label} from the layout?`)&&this.change(async()=>{await this.api.run("remove",s?{kind:"fixture",id:t.fixture}:{kind:"light",id:t.label}),this.selected=null})}removeAnchor(t){window.confirm(`Remove the anchor ${t}? Scenes that aim at it will stop working.`)&&this.change(async()=>{await this.api.run("remove",{kind:"anchor",id:t}),this.selectedAnchor=null})}updated(t){t.has("naming")&&this.naming&&this.renderRoot.querySelector('input[name="name"]')?.focus()}get floorSpots(){return(this.home?.spots??[]).filter(t=>t.floor===this.floorId)}get previewing(){return this.sceneId!==null&&!!this.preview?.steps.length}looks(){let t=new Map,e=this.previewing?this.preview.steps[this.step]:void 0,s=this.matching,n=new Map((s?.colours??[]).map(o=>[o.entity,o]));for(let o of this.floorSpots){if(s?.colours.length&&o.fixture===s.fixture){let a=n.get(s.picks[o.label]??"");t.set(o.label,a?{fill:a.fill,glow:.8,text:a.colour}:{fill:null,glow:0,faded:!0,text:"not said yet"});continue}if(!e){t.set(o.label,Yt(o,o.entity?this._hass?.states[o.entity]:void 0));continue}let l=e[o.label];l?t.set(o.label,{fill:l.on?l.fill:null,glow:l.on?.7:0,text:l.text}):t.set(o.label,{fill:null,glow:0,faded:!0,text:o.entity?"not set by this scene":"no bulb yet"})}return t}render(){if(this.problem&&!this.home)return h`<div class="empty"><h2>Lightstage could not load</h2><p>${this.problem}</p></div>`;if(!this.home)return h`<div class="empty"><p>Loading…</p></div>`;let t=this.floorIds,e=this.home.layout.floors.find(o=>o.id===this.floorId),s=this.drawing,n=this.looks();return h`
      <header>
        ${this.narrow?h`<button class="icon" aria-label="Menu" @click=${this.toggleMenu}>☰</button>`:d}
        <h1>Lightstage</h1>
        ${t.length>1||this.editing_layout?h`<nav aria-label="Floors">
              ${t.map(o=>h`<button
                    class="tab ${o===this.floorId?"on":""}"
                    aria-pressed=${o===this.floorId}
                    @click=${()=>this.showFloor(o)}
                  >
                    ${this.home.layout.floors.find(l=>l.id===o)?.name??o}
                  </button>`)}
              ${this.editing_layout?h`<button
                    class="tab"
                    aria-label="Add a floor"
                    title="Add a floor"
                    @click=${()=>this.naming={kind:"floor"}}
                  >
                    +
                  </button>`:d}
            </nav>`:d}
        <span class="grow"></span>
        ${this.statusChip()}
        ${t.length?h`<button
              class="tab ${this.editing_layout?"on":""}"
              aria-pressed=${this.editing_layout}
              @click=${this.toggleEditing}
            >
              ${this.editing_layout?"Done":"Edit layout"}
            </button>`:d}
      </header>
      <main>
        <section class="plan">
          ${t.length?h`<ls-plan
                  .floor=${e}
                  .spots=${this.floorSpots}
                  .looks=${n}
                  .selected=${this.matching?this.matching.current:this.selected}
                  .selectedAnchor=${this.selectedAnchor}
                  .editable=${this.editing_layout&&!this.adding&&!this.matching}
                  .picture=${this.picture}
                  .movePicture=${this.movePicture}
                  .selectedRoom=${this.selectedRoom}
                  .selectedCorner=${this.corner?.room===this.selectedRoom?this.corner.index:null}
                  @wall-tapped=${o=>this.reshape(o.detail.index,!0)}
                  @corner-selected=${o=>{this.selectedRoom&&(this.corner={room:this.selectedRoom,index:o.detail.index})}}
                  .sketch=${s?.points??[]}
                  .pointing=${!!s&&!this.naming}
                  @plan-tapped=${this.onPointTapped}
                  @room-selected=${o=>{this.selected=null,this.selectedAnchor=null,this.selectedRoom=o.detail.id}}
                  @spot-selected=${this.onPlanTap}
                  @anchor-selected=${o=>{this.selected=null,this.selectedRoom=null,this.selectedAnchor=this.editing_layout?o.detail.id:null}}
                  @item-moved=${this.onMoved}
                ></ls-plan>
                ${this.editing_layout?this.editBar():d}
                <div class="mode ${this.previewing||this.adding||s||this.matching?"preview":""}">
                  ${this.matching?this.matching.blinked?h`Tap the light that blinked.`:this.matching.dots?.length?h`Tap a light, then its number in the picture.`:this.matching.colours.length?h`Tap a light, then the colour it is showing.`:h`Blink a bulb, then tap the light that blinked.`:s?.kind==="room"?s.points.length<3?h`Tap each corner of the room in turn.`:h`Tap the first corner again, or Finish room, to close it.`:s?.kind==="scale"?h`Tap the two ends of something whose length you know.`:this.movePicture?h`Drag the picture into place.`:this.adding?h`Tap the plan where the
                      ${this.adding.kind==="anchor"?"anchor":"light"} is.`:this.previewing?h`Preview of <b>${this.preview.report.name}</b>${this.preview.steps.length>1?h`, step ${this.step+1} of ${this.preview.steps.length}`:d}.
                        No light is touched.`:h`The lights as they are now.`}
                </div>
                ${this.editing_layout?d:this.spotCard(n)}`:h`<div class="empty">
                <h2>No layout yet</h2>
                <p>
                  Lightstage needs to know where the lights are. Start a floor to draw its rooms
                  here, over a floor plan picture if you have one. An agent can also set a home up
                  with you through the Lightstage tools.
                </p>
                <p>
                  <button class="primary" @click=${()=>this.naming={kind:"floor"}}>
                    Start a floor
                  </button>
                </p>
                <p>${this.layoutFile("Bring in a layout file")}</p>
                <p class="hint">
                  A layout file comes from the scan tool, from an agent or from another
                  Lightstage. To try the made-up example house instead, remove Lightstage and
                  add it again with the example house ticked.
                </p>
                ${this.naming?.kind==="floor"?this.namingCard():d}
              </div>`}
        </section>
        <aside>${this.editing_layout?this.editCard():d} ${this.scenesCard()}</aside>
      </main>
      ${this.toast?h`<div class="toast ${this.toast.bad?"bad":""}" role="status">
            <span>${this.toast.text}</span>
            <button class="icon" aria-label="Dismiss" @click=${()=>this.toast=void 0}>
              ×
            </button>
          </div>`:d}
    `}statusChip(){let t=this.home.status;return t.playing?h`<span class="status">
      <span class="dot"></span>
      <span class="what"
        >${t.playing}${t.moving?h` · step ${(t.step??0)+1}`:d}</span
      >
      <button ?disabled=${this.busy} @click=${()=>this.stop(!0)} title="Stop and put the lights back as they were">
        Stop
      </button>
      <button class="plain" ?disabled=${this.busy} @click=${()=>this.stop(!1)} title="Stop and leave the lights as the scene set them">
        Keep
      </button>
    </span>`:t.last_stop&&t.last_stop!=="it was stopped"?h`<span class="status quiet" title="Why the last scene stopped"
            >Stopped: ${t.last_stop}</span
          >`:d}spotCard(t){let e=this.home.spots.find(l=>l.label===this.selected);if(!e)return d;let n=(e.entity?this._hass?.states[e.entity]:void 0)?.attributes.friendly_name,o=t.get(e.label);return h`<div class="card spotcard">
      <div class="row">
        <h2>${e.label}</h2>
        <button class="icon" aria-label="Close" @click=${()=>this.selected=null}>×</button>
      </div>
      <dl>
        <dt>${this.previewing?"In this step":"Now"}</dt>
        <dd>${o?.text??""}</dd>
        <dt>Bulb</dt>
        <dd>
          ${e.entity?h`${n??e.entity}<br /><code>${e.entity}</code>`:h`No bulb matched to this spot yet.`}
        </dd>
        <dt>Where</dt>
        <dd>
          ${e.room??"no room"}, at ${e.at[0]}, ${e.at[1]} m, ${e.at[2]} m
          high${e.estimated?h` <em>(estimated, not measured)</em>`:d}
        </dd>
        <dt>Kind</dt>
        <dd>${e.role}, ${e.mount}, beam ${e.beam}</dd>
        ${e.fixture!==e.label?h`<dt>Fixture</dt><dd>${e.fixture}</dd>`:d}
        ${e.switch?h`<dt>Wall switch</dt><dd>${e.switch}: it loses power when that is off</dd>`:d}
      </dl>
    </div>`}matchCard(){let t=this.matching,e=this.fixtureSpots(t.fixture),s=new Map(Object.entries(t.picks).map(([a,c])=>[c,a])),n=a=>a.split("/").pop()??a,o=Object.keys(t.picks).length,l=t.colours.length>0;return h`<div class="card editcard">
      <div class="row">
        <h2>Which bulb is where: ${t.fixture}</h2>
        <button class="icon" aria-label="Cancel" @click=${this.cancelMatch}>×</button>
      </div>
      ${t.dots?h`${t.picture?h`<div class="still">
                  <img src=${t.picture} alt="The lights as the video saw them" />
                  ${t.dots.map(a=>h`<span
                        class="dot"
                        style="left:${a.x*100}%;top:${a.y*100}%;background:${a.fill}"
                        >${a.colour}</span
                      >`)}
                </div>`:d}
            <p class="hint">
              ${t.dots.length?h`The video showed ${t.dots.length}
                  ${t.dots.length>1?"bulbs":"bulb"}, numbered in the picture. For each
                  light on the plan, tap the number it has in the picture.`:h`The video showed none of the bulbs.`}
            </p>`:d}
      ${l?h`${t.dots?d:h`<p class="hint">
                  Each bulb is showing a different colour. Look at the real lights. For each light
                  on the plan, tap the colour it is showing. The colours stay for three minutes.
                </p>`}
            ${this.home.status.playing||t.dots?d:h`<p class="hint">
                  The colours have gone and the lights are back as they were.
                  <button
                    ?disabled=${this.busy}
                    @click=${()=>this.showColours(t.fixture,t.colours.map(a=>a.entity),t.picks)}
                  >
                    Show them again
                  </button>
                </p>`}
            ${t.current?h`<p><b>${t.current}</b> is ${t.dots?"number":"showing"}:</p>`:h`<p>Tap a light on the plan.</p>`}
            <div class="chips">
              ${t.colours.map(a=>h`<button
                    class="chip ${t.picks[t.current??""]===a.entity?"on":""}"
                    title=${this.bulbName(a.entity)}
                    ?disabled=${!t.current}
                    @click=${()=>this.pick(a.entity)}
                  >
                    <span class="swatch" style="background:${a.fill}"></span>
                    ${a.colour}${s.has(a.entity)?h` <small>at ${n(s.get(a.entity))}</small>`:d}
                  </button>`)}
              <button class="chip" ?disabled=${!t.current} @click=${()=>this.pick(null)}>
                None of these
              </button>
            </div>
            <p class="hint">
              ${o} of ${e.length} lights said.
              ${t.later.length?h`${t.later.length} more bulbs take their turn after you save.`:d}
              ${t.silent.length?h`${t.silent.length} did not answer: ${t.silent.map(a=>this.bulbName(a)).join(", ")}.`:d}
            </p>
            <div class="buttons">
              <button class="primary" ?disabled=${this.busy||!o} @click=${this.saveMatch}>
                Save
              </button>
              <button class="plain" ?disabled=${this.busy} @click=${this.cancelMatch}>
                ${t.dots?"Cancel":"Cancel and put the lights back"}
              </button>
            </div>`:d}
      ${t.whiteOnly.length?h`<p class="hint">
              ${l?"After saving, these":"These"}
              ${t.dots?"were not seen in the video":"cannot show colour"}, so they are
              found one at a time: blink one, then tap the light that blinked.
            </p>
            ${t.whiteOnly.map(a=>h`<div class="row bulb">
                  <span>${this.bulbName(a)}${t.blinked===a?" blinked":""}</span>
                  <button ?disabled=${this.busy||l} @click=${()=>this.blink(a,!0)}>
                    ${t.blinked===a?"Blink again":"Blink"}
                  </button>
                </div>`)}`:d}
      ${l?d:h`<div class="buttons">
            <button class="primary" @click=${this.cancelMatch}>Done</button>
          </div>`}
    </div>`}editCard(){if(this.filming)return this.filmCard();if(this.matching)return this.matchCard();if(this.naming)return this.namingCard();if(this.selectedRoom)return this.roomForm();if(this.selectedAnchor)return this.anchorCard();let t=this.home.spots.find(e=>e.label===this.selected);return t?this.spotForm(t):this.pictureCard?this.pictureForm():h`<div class="card editcard">
      <h2>Editing the layout</h2>
      <p class="hint">
        Drag a light or an anchor to move it. Drag a fixture's name to move all of its lights
        together. Tap a light to describe it, choose its bulb or remove it. Tap a room's name to
        reshape or describe the room.
      </p>
      <p class="hint">
        To find out which bulb is at which light, tap a light and choose Find its bulbs.
      </p>
      <p class="hint">Every change is checked and saved as you make it. Undo takes the last one back.</p>
      <div class="buttons">${this.layoutFile("Bring in a layout file")}</div>
      <p class="hint">
        Its floors replace the floors here that have the same name, and join the others.
      </p>
    </div>`}editBar(){let t=this.drawing;if(this.matching)return d;if(t)return h`<div class="editbar">
        ${t.kind==="room"?h`<button
                class="primary"
                ?disabled=${t.points.length<3}
                @click=${()=>this.naming={kind:"room"}}
              >
                Finish room
              </button>
              <button
                ?disabled=${!t.points.length}
                @click=${()=>this.drawing={kind:"room",points:t.points.slice(0,-1)}}
              >
                Back one corner
              </button>`:d}
        <button
          @click=${()=>{this.drawing=null,this.naming=null}}
        >
          Cancel
        </button>
      </div>`;let e=!this.floorInLayout;return h`<div class="editbar">
      <button ?disabled=${this.busy||e} @click=${()=>this.adding={kind:"light"}}>
        Add light
      </button>
      <button ?disabled=${this.busy||e} @click=${()=>this.adding={kind:"anchor"}}>
        Add anchor
      </button>
      <button ?disabled=${this.busy} @click=${()=>this.startDrawing("room")}>Add room</button>
      <button
        class=${this.pictureCard?"pressed":""}
        aria-pressed=${this.pictureCard}
        @click=${()=>{this.pictureCard=!this.pictureCard,this.movePicture=!1,this.selected=null,this.selectedAnchor=null,this.selectedRoom=null}}
      >
        Plan image
      </button>
      <button ?disabled=${this.busy||!this.undo.length} @click=${this.undoLast}>Undo</button>
      ${this.adding?h`<button class="plain" @click=${()=>this.adding=null}>Cancel</button>`:d}
    </div>`}pictureForm(){let t=this.floorId?this.home.plans[this.floorId]:void 0,e=h`<label class="file">
      <span class="button ${t?"":"primary"}">${t?"Replace the picture":"Choose a picture"}</span>
      <input type="file" accept="image/png,image/jpeg,image/webp" @change=${this.onPictureChosen} />
    </label>`;return h`<div class="card editcard">
      <div class="row">
        <h2>Plan image for ${this.floorId}</h2>
        <button class="icon" aria-label="Close" @click=${()=>this.pictureCard=!1}>×</button>
      </div>
      ${t?h`<p class="hint">
              Draw rooms over it with Add room. One pixel is
              ${(t.metres_per_pixel*100).toFixed(2)} cm.
            </p>
            <div class="buttons">
              <button class="primary" @click=${()=>this.startDrawing("scale")}>Set the scale</button>
              <button
                class=${this.movePicture?"pressed":""}
                aria-pressed=${this.movePicture}
                @click=${()=>this.movePicture=!this.movePicture}
              >
                ${this.movePicture?"Done moving":"Move the picture"}
              </button>
            </div>
            <label>
              How strongly it shows
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                .value=${String(t.opacity)}
                @change=${s=>this.plan_(()=>this.api.setPlan(this.floorId,{opacity:Number(s.target.value)}))}
              />
            </label>
            <div class="buttons">
              ${e}
              <button class="plain" ?disabled=${this.busy} @click=${this.removePicture}>
                Remove the picture
              </button>
            </div>`:h`<p class="hint">
              A floor plan, or a top-down picture from a scan, to draw rooms over. PNG, JPEG or
              WebP, up to 12 MB.
            </p>
            <div class="buttons">${e}</div>`}
      <p class="hint">
        The picture stays in Home Assistant and only administrators can see it. It is deleted if
        Lightstage is removed.
      </p>
    </div>`}roomForm(){let t=this.selectedRoom,e=this.home.layout.floors.flatMap(n=>n.rooms??[]).find(n=>n.id===t);if(!e)return d;let s=Object.values(this._hass?.areas??{}).sort((n,o)=>n.name.localeCompare(o.name));return kt(`${t}|${this.undo.length}`,h`<form class="card editcard" @submit=${n=>this.saveRoom(n,t)}>
        <div class="row">
          <h2>Room: ${e.name??e.id}</h2>
          <button type="button" class="icon" aria-label="Close" @click=${()=>this.selectedRoom=null}>
            ×
          </button>
        </div>
        <p class="hint">
          A room can be any shape. Drag a corner to move it, tap the plus on a wall to add a
          corner there, or tap a corner to take it away. <code>${e.id}</code>
        </p>
        ${this.corner?.room===t&&(e.outline?.length??0)>3?h`<div class="buttons">
              <button type="button" ?disabled=${this.busy} @click=${()=>this.reshape(this.corner.index,!1)}>
                Remove this corner
              </button>
            </div>`:d}
        <div class="pair">
          <label>Name <input name="name" value=${e.name??""} placeholder=${e.id} autocomplete="off" /></label>
          <label>
            Ceiling, m
            <input name="height" type="number" step="0.01" min="0.5" max="20" value=${e.height??""} placeholder="2.4" />
          </label>
        </div>
        <label>
          Home Assistant area
          <select name="area">
            <option value="">None</option>
            ${e.area&&!s.some(n=>n.area_id===e.area)?h`<option value=${e.area} selected>${e.area}</option>`:d}
            ${s.map(n=>h`<option value=${n.area_id} ?selected=${n.area_id===e.area}>
                  ${n.name}
                </option>`)}
          </select>
        </label>
        <p class="hint">With an area, identifying bulbs can offer the lights in it that are not placed yet.</p>
        <div class="buttons">
          <button class="primary" ?disabled=${this.busy}>Save</button>
          <button type="button" class="plain" ?disabled=${this.busy} @click=${()=>this.removeRoom(t)}>
            Remove
          </button>
        </div>
      </form>`)}namingCard(){let t=this.naming,e={light:{title:"New light",ask:"What is it called?",example:"Floor lamp"},anchor:{title:"New anchor",ask:"What is it called?",example:"Armchair"},room:{title:"New room",ask:"What is the room called?",example:"Kitchen"},floor:{title:"New floor",ask:"A short name for the floor",example:"ground"},scale:{title:"Set the scale",ask:"How long is that, in metres?",example:"3.5"}}[t.kind],s=()=>{this.naming=null,t.kind==="scale"&&(this.drawing=null)};return h`<form class="card editcard" @submit=${this.addNamed}>
      <div class="row">
        <h2>${e.title}</h2>
        <button type="button" class="icon" aria-label="Cancel" @click=${s}>×</button>
      </div>
      <label>
        ${e.ask}
        <input
          name="name"
          required
          autocomplete="off"
          inputmode=${t.kind==="scale"?"decimal":"text"}
          placeholder=${e.example}
        />
      </label>
      <p class="hint">
        ${t.kind==="light"?h`At ${t.x}, ${t.y} m, marked as estimated. It has no bulb yet: choose
              one after adding it.`:t.kind==="anchor"?h`At ${t.x}, ${t.y} m, marked as estimated. Scenes can aim at an
                anchor: nearest to it, away from it.`:t.kind==="room"?h`${this.drawing?.points.length??0} corners. Its ceiling height and Home
                  Assistant area can be set afterwards.`:t.kind==="floor"?h`The floor is kept once it has its first room.`:h`The picture is resized so that the two points are this far apart. The
                    first point stays where it is.`}
      </p>
      <div class="buttons">
        <button class="primary" ?disabled=${this.busy}>
          ${t.kind==="scale"?"Set":"Add"}
        </button>
      </div>
    </form>`}anchorCard(){let t=this.selectedAnchor,e=this.home.layout.floors.flatMap(s=>s.anchors??[]).find(s=>s.id===t);return e?h`<div class="card editcard">
      <div class="row">
        <h2>Anchor: ${e.name??e.id}</h2>
        <button class="icon" aria-label="Close" @click=${()=>this.selectedAnchor=null}>×</button>
      </div>
      <p class="hint">
        <code>${e.id}</code>, at ${e.at[0]}, ${e.at[1]} m${e.room?h`, in ${e.room}`:d}. Drag it to move it.
      </p>
      <div class="buttons">
        <button ?disabled=${this.busy} @click=${()=>this.removeAnchor(t)}>Remove</button>
      </div>
    </div>`:d}spotForm(t){let e=this.fixture(t.fixture),s=e?.shape==="path",n=e?.lights?.length??1,o=a=>this._hass?.states[a]?.attributes.friendly_name??a,l=(a,c)=>a.map(u=>h`<option ?selected=${u===c}>${u}</option>`);return kt(`${t.label}|${this.undo.length}|${t.entity}`,h`<form class="card editcard" @submit=${a=>this.saveSpot(a,t)}>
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
            ${t.entity?h`<option value=${t.entity} selected>${o(t.entity)}</option>`:d}
            ${this.unplaced.filter(a=>!a.is_group).map(a=>h`<option value=${a.entity}>
                    ${a.name}${a.area?` (${a.area})`:""}
                  </option>`)}
          </select>
        </label>
        <div class="buttons">
          <button type="button" ?disabled=${this.busy} @click=${()=>this.showColours(t.fixture)}>
            ${n>1?"Find its bulbs by colour":"Find its bulb by colour"}
          </button>
          ${n>1?h`<button
                type="button"
                ?disabled=${this.busy}
                @click=${()=>{this.selected=null,this.filming={fixture:t.fixture,stage:"ready"}}}
              >
                Find its bulbs with a camera
              </button>`:d}
          <button
            type="button"
            ?disabled=${this.busy}
            @click=${a=>{let c=a.target.closest("form"),u=String(new FormData(c).get("entity")??"");u?this.blink(u,!1):this.say("Choose a bulb to blink first.",!0)}}
          >
            Blink this bulb
          </button>
        </div>
        <p class="hint">Both turn lights on for a moment, then put them back as they were.</p>
        ${s?d:h`<div class="pair">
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
            <label>Role <select name="role">${l(Pe,t.role)}</select></label>
            <label>Mount <select name="mount">${l(Ce,t.mount)}</select></label>
            <label>Beam <select name="beam">${l(Te,t.beam)}</select></label>
          </div>
          <label>
            Wall switch that cuts its power
            <input name="switch" value=${e?.switch??""} autocomplete="off" placeholder="none" />
          </label>
        </fieldset>
        <div class="buttons">
          <button class="primary" ?disabled=${this.busy}>Save</button>
          ${s?d:h`<button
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
      </form>`)}scenesCard(){let t=this.home.scenes;return h`<div class="card">
      <div class="row">
        <h2>Scenes</h2>
        <button ?disabled=${this.sceneId===""} @click=${this.newScene}>New</button>
      </div>
      ${t.length?h`<ul class="scenes">
            ${t.map(e=>h`<li>
                  <button
                    class="scene ${e.scene_id===this.sceneId?"on":""}"
                    aria-pressed=${e.scene_id===this.sceneId}
                    @click=${()=>this.openScene(e.scene_id)}
                  >
                    <span class="name">${e.name}</span>
                    ${e.moves?h`<span class="tag">moves</span>`:d}
                    ${e.description?h`<span class="about">${e.description}</span>`:d}
                  </button>
                </li>`)}
          </ul>`:h`<p class="hint">No scenes saved yet.</p>`}
      ${this.sceneId!==null?this.sceneDetail():d}
    </div>`}sceneDetail(){let t=this.preview?.report,e=this.preview?.steps.length??0,s=Object.entries(t?.cost??{});return h`<div class="detail">
      ${this.previewProblem?h`<p class="bad">${this.previewProblem}</p>`:d}
      ${t?h`
            <p class=${t.ok?"good":"bad"}>
              ${t.ok?h`Ready: ${t.lights} light${t.lights===1?"":"s"}${t.moves?h`, ${t.steps} steps of ${t.step_seconds} s`:d}.`:h`This scene cannot play yet.`}
            </p>
            ${this.list("",t.problems,"bad")}
            ${this.list("",t.notes)}
            ${t.waiting.length?h`<p class="hint">Waiting for a bulb: ${t.waiting.join(", ")}.</p>`:d}
            ${this.list("These lights cannot do what was asked:",t.cannot)}
            ${s.map(([n,o])=>h`<p class="hint ${o.fits?"":"bad"}">
                  ${o.commands} command${o.commands===1?"":"s"} a step${s.length>1?h` on ${n}`:d};
                  the network takes ${o.commands_per_second} a second.
                </p>`)}
          `:d}
      ${e>1?h`<div class="steps">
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
          </div>`:d}
      ${this.editing?h`<textarea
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
            </div>`:h`<div class="buttons">
            <button class="primary" ?disabled=${this.busy||!t?.ok} @click=${this.play}>
              Play on the lights
            </button>
            <button @click=${()=>this.editing=!0}>Edit as text</button>
            <button class="plain" ?disabled=${this.busy} @click=${this.deleteScene}>Delete</button>
            <button class="plain" @click=${()=>this.closeScene()}>Close</button>
          </div>`}
    </div>`}list(t,e,s=""){return e.length?h`${t?h`<p class="hint">${t}</p>`:d}
      <ul class="lines ${s}">
        ${e.map(n=>h`<li>${n}</li>`)}
      </ul>`:d}};v.styles=q`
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
      text-align: left;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 8px 0;
    }
    button.chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      border-radius: 22px;
      padding: 6px 14px 6px 8px;
    }
    button.chip.on {
      border-color: var(--primary-color, #03a9f4);
      box-shadow: inset 0 0 0 1px var(--primary-color, #03a9f4);
    }
    button.chip small {
      color: var(--secondary-text-color, #727272);
    }
    .swatch {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      border: 1px solid var(--divider-color, #ccc);
      flex: none;
    }
    .row.bulb {
      margin: 6px 0;
      gap: 8px;
    }
    button.pressed {
      border-color: var(--primary-color, #03a9f4);
      box-shadow: inset 0 0 0 1px var(--primary-color, #03a9f4);
    }
    .still {
      position: relative;
      margin: 8px 0;
      line-height: 0;
    }
    .still img {
      width: 100%;
      border-radius: 8px;
    }
    .dot {
      position: absolute;
      transform: translate(-50%, -50%);
      min-width: 22px;
      height: 22px;
      border-radius: 11px;
      border: 2px solid #000;
      box-sizing: border-box;
      color: #000;
      font: 700 12px/18px sans-serif;
      text-align: center;
    }
    label.file {
      display: inline-flex;
      width: auto;
      flex: none;
      margin: 0;
      cursor: pointer;
    }
    label.file input {
      position: absolute;
      width: 1px;
      height: 1px;
      opacity: 0;
    }
    .button {
      display: inline-flex;
      align-items: center;
      font-size: 14px;
      color: var(--primary-text-color, #212121);
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 8px;
      padding: 6px 12px;
      min-height: 36px;
      box-sizing: border-box;
    }
    .button.primary {
      background: var(--primary-color, #03a9f4);
      border-color: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
    }
    label.file:focus-within .button {
      outline: 2px solid var(--primary-color, #03a9f4);
      outline-offset: 2px;
    }
    input[type="range"] {
      accent-color: var(--primary-color, #03a9f4);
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
  `,m([k({type:Boolean,reflect:!0})],v.prototype,"narrow",2),m([b()],v.prototype,"home",2),m([b()],v.prototype,"problem",2),m([b()],v.prototype,"floorId",2),m([b()],v.prototype,"selected",2),m([b()],v.prototype,"sceneId",2),m([b()],v.prototype,"editing",2),m([b()],v.prototype,"text",2),m([b()],v.prototype,"preview",2),m([b()],v.prototype,"previewProblem",2),m([b()],v.prototype,"step",2),m([b()],v.prototype,"running",2),m([b()],v.prototype,"busy",2),m([b()],v.prototype,"toast",2),m([b()],v.prototype,"editing_layout",2),m([b()],v.prototype,"selectedAnchor",2),m([b()],v.prototype,"adding",2),m([b()],v.prototype,"naming",2),m([b()],v.prototype,"drawing",2),m([b()],v.prototype,"selectedRoom",2),m([b()],v.prototype,"corner",2),m([b()],v.prototype,"matching",2),m([b()],v.prototype,"filming",2),m([b()],v.prototype,"pictureCard",2),m([b()],v.prototype,"movePicture",2),m([b()],v.prototype,"newFloors",2),m([b()],v.prototype,"pictures",2),m([b()],v.prototype,"undo",2),m([b()],v.prototype,"unplaced",2);customElements.get("lightstage-panel")||customElements.define("lightstage-panel",v);export{v as LightstagePanel};
