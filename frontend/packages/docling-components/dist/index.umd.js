(function(global, factory) {
  typeof exports === "object" && typeof module !== "undefined" ? factory(exports) : typeof define === "function" && define.amd ? define(["exports"], factory) : (global = typeof globalThis !== "undefined" ? globalThis : global || self, factory(global.DoclingComponents = {}));
})(this, (function(exports2) {
  "use strict";
  /**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   */
  var _a;
  const t$2 = (t2) => (e2, o2) => {
    void 0 !== o2 ? o2.addInitializer((() => {
      customElements.define(t2, e2);
    })) : customElements.define(t2, e2);
  };
  /**
   * @license
   * Copyright 2019 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   */
  const t$1 = globalThis, e$2 = t$1.ShadowRoot && (void 0 === t$1.ShadyCSS || t$1.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, s$2 = Symbol(), o$5 = /* @__PURE__ */ new WeakMap();
  let n$3 = class n {
    constructor(t2, e2, o2) {
      if (this._$cssResult$ = true, o2 !== s$2) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
      this.cssText = t2, this.t = e2;
    }
    get styleSheet() {
      let t2 = this.o;
      const s2 = this.t;
      if (e$2 && void 0 === t2) {
        const e2 = void 0 !== s2 && 1 === s2.length;
        e2 && (t2 = o$5.get(s2)), void 0 === t2 && ((this.o = t2 = new CSSStyleSheet()).replaceSync(this.cssText), e2 && o$5.set(s2, t2));
      }
      return t2;
    }
    toString() {
      return this.cssText;
    }
  };
  const r$5 = (t2) => new n$3("string" == typeof t2 ? t2 : t2 + "", void 0, s$2), i$4 = (t2, ...e2) => {
    const o2 = 1 === t2.length ? t2[0] : e2.reduce(((e3, s2, o3) => e3 + ((t3) => {
      if (true === t3._$cssResult$) return t3.cssText;
      if ("number" == typeof t3) return t3;
      throw Error("Value passed to 'css' function must be a 'css' function result: " + t3 + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
    })(s2) + t2[o3 + 1]), t2[0]);
    return new n$3(o2, t2, s$2);
  }, S$1 = (s2, o2) => {
    if (e$2) s2.adoptedStyleSheets = o2.map(((t2) => t2 instanceof CSSStyleSheet ? t2 : t2.styleSheet));
    else for (const e2 of o2) {
      const o3 = document.createElement("style"), n2 = t$1.litNonce;
      void 0 !== n2 && o3.setAttribute("nonce", n2), o3.textContent = e2.cssText, s2.appendChild(o3);
    }
  }, c$2 = e$2 ? (t2) => t2 : (t2) => t2 instanceof CSSStyleSheet ? ((t3) => {
    let e2 = "";
    for (const s2 of t3.cssRules) e2 += s2.cssText;
    return r$5(e2);
  })(t2) : t2;
  /**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   */
  const { is: i$3, defineProperty: e$1, getOwnPropertyDescriptor: h$2, getOwnPropertyNames: r$4, getOwnPropertySymbols: o$4, getPrototypeOf: n$2 } = Object, a$1 = globalThis, c$1 = a$1.trustedTypes, l$1 = c$1 ? c$1.emptyScript : "", p$1 = a$1.reactiveElementPolyfillSupport, d$1 = (t2, s2) => t2, u$1 = { toAttribute(t2, s2) {
    switch (s2) {
      case Boolean:
        t2 = t2 ? l$1 : null;
        break;
      case Object:
      case Array:
        t2 = null == t2 ? t2 : JSON.stringify(t2);
    }
    return t2;
  }, fromAttribute(t2, s2) {
    let i2 = t2;
    switch (s2) {
      case Boolean:
        i2 = null !== t2;
        break;
      case Number:
        i2 = null === t2 ? null : Number(t2);
        break;
      case Object:
      case Array:
        try {
          i2 = JSON.parse(t2);
        } catch (t3) {
          i2 = null;
        }
    }
    return i2;
  } }, f$1 = (t2, s2) => !i$3(t2, s2), b$1 = { attribute: true, type: String, converter: u$1, reflect: false, useDefault: false, hasChanged: f$1 };
  Symbol.metadata ?? (Symbol.metadata = Symbol("metadata")), a$1.litPropertyMetadata ?? (a$1.litPropertyMetadata = /* @__PURE__ */ new WeakMap());
  let y$1 = class y extends HTMLElement {
    static addInitializer(t2) {
      this._$Ei(), (this.l ?? (this.l = [])).push(t2);
    }
    static get observedAttributes() {
      return this.finalize(), this._$Eh && [...this._$Eh.keys()];
    }
    static createProperty(t2, s2 = b$1) {
      if (s2.state && (s2.attribute = false), this._$Ei(), this.prototype.hasOwnProperty(t2) && ((s2 = Object.create(s2)).wrapped = true), this.elementProperties.set(t2, s2), !s2.noAccessor) {
        const i2 = Symbol(), h2 = this.getPropertyDescriptor(t2, i2, s2);
        void 0 !== h2 && e$1(this.prototype, t2, h2);
      }
    }
    static getPropertyDescriptor(t2, s2, i2) {
      const { get: e2, set: r2 } = h$2(this.prototype, t2) ?? { get() {
        return this[s2];
      }, set(t3) {
        this[s2] = t3;
      } };
      return { get: e2, set(s3) {
        const h2 = e2 == null ? void 0 : e2.call(this);
        r2 == null ? void 0 : r2.call(this, s3), this.requestUpdate(t2, h2, i2);
      }, configurable: true, enumerable: true };
    }
    static getPropertyOptions(t2) {
      return this.elementProperties.get(t2) ?? b$1;
    }
    static _$Ei() {
      if (this.hasOwnProperty(d$1("elementProperties"))) return;
      const t2 = n$2(this);
      t2.finalize(), void 0 !== t2.l && (this.l = [...t2.l]), this.elementProperties = new Map(t2.elementProperties);
    }
    static finalize() {
      if (this.hasOwnProperty(d$1("finalized"))) return;
      if (this.finalized = true, this._$Ei(), this.hasOwnProperty(d$1("properties"))) {
        const t3 = this.properties, s2 = [...r$4(t3), ...o$4(t3)];
        for (const i2 of s2) this.createProperty(i2, t3[i2]);
      }
      const t2 = this[Symbol.metadata];
      if (null !== t2) {
        const s2 = litPropertyMetadata.get(t2);
        if (void 0 !== s2) for (const [t3, i2] of s2) this.elementProperties.set(t3, i2);
      }
      this._$Eh = /* @__PURE__ */ new Map();
      for (const [t3, s2] of this.elementProperties) {
        const i2 = this._$Eu(t3, s2);
        void 0 !== i2 && this._$Eh.set(i2, t3);
      }
      this.elementStyles = this.finalizeStyles(this.styles);
    }
    static finalizeStyles(s2) {
      const i2 = [];
      if (Array.isArray(s2)) {
        const e2 = new Set(s2.flat(1 / 0).reverse());
        for (const s3 of e2) i2.unshift(c$2(s3));
      } else void 0 !== s2 && i2.push(c$2(s2));
      return i2;
    }
    static _$Eu(t2, s2) {
      const i2 = s2.attribute;
      return false === i2 ? void 0 : "string" == typeof i2 ? i2 : "string" == typeof t2 ? t2.toLowerCase() : void 0;
    }
    constructor() {
      super(), this._$Ep = void 0, this.isUpdatePending = false, this.hasUpdated = false, this._$Em = null, this._$Ev();
    }
    _$Ev() {
      var _a2;
      this._$ES = new Promise(((t2) => this.enableUpdating = t2)), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), (_a2 = this.constructor.l) == null ? void 0 : _a2.forEach(((t2) => t2(this)));
    }
    addController(t2) {
      var _a2;
      (this._$EO ?? (this._$EO = /* @__PURE__ */ new Set())).add(t2), void 0 !== this.renderRoot && this.isConnected && ((_a2 = t2.hostConnected) == null ? void 0 : _a2.call(t2));
    }
    removeController(t2) {
      var _a2;
      (_a2 = this._$EO) == null ? void 0 : _a2.delete(t2);
    }
    _$E_() {
      const t2 = /* @__PURE__ */ new Map(), s2 = this.constructor.elementProperties;
      for (const i2 of s2.keys()) this.hasOwnProperty(i2) && (t2.set(i2, this[i2]), delete this[i2]);
      t2.size > 0 && (this._$Ep = t2);
    }
    createRenderRoot() {
      const t2 = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
      return S$1(t2, this.constructor.elementStyles), t2;
    }
    connectedCallback() {
      var _a2;
      this.renderRoot ?? (this.renderRoot = this.createRenderRoot()), this.enableUpdating(true), (_a2 = this._$EO) == null ? void 0 : _a2.forEach(((t2) => {
        var _a3;
        return (_a3 = t2.hostConnected) == null ? void 0 : _a3.call(t2);
      }));
    }
    enableUpdating(t2) {
    }
    disconnectedCallback() {
      var _a2;
      (_a2 = this._$EO) == null ? void 0 : _a2.forEach(((t2) => {
        var _a3;
        return (_a3 = t2.hostDisconnected) == null ? void 0 : _a3.call(t2);
      }));
    }
    attributeChangedCallback(t2, s2, i2) {
      this._$AK(t2, i2);
    }
    _$ET(t2, s2) {
      var _a2;
      const i2 = this.constructor.elementProperties.get(t2), e2 = this.constructor._$Eu(t2, i2);
      if (void 0 !== e2 && true === i2.reflect) {
        const h2 = (void 0 !== ((_a2 = i2.converter) == null ? void 0 : _a2.toAttribute) ? i2.converter : u$1).toAttribute(s2, i2.type);
        this._$Em = t2, null == h2 ? this.removeAttribute(e2) : this.setAttribute(e2, h2), this._$Em = null;
      }
    }
    _$AK(t2, s2) {
      var _a2, _b;
      const i2 = this.constructor, e2 = i2._$Eh.get(t2);
      if (void 0 !== e2 && this._$Em !== e2) {
        const t3 = i2.getPropertyOptions(e2), h2 = "function" == typeof t3.converter ? { fromAttribute: t3.converter } : void 0 !== ((_a2 = t3.converter) == null ? void 0 : _a2.fromAttribute) ? t3.converter : u$1;
        this._$Em = e2;
        const r2 = h2.fromAttribute(s2, t3.type);
        this[e2] = r2 ?? ((_b = this._$Ej) == null ? void 0 : _b.get(e2)) ?? r2, this._$Em = null;
      }
    }
    requestUpdate(t2, s2, i2) {
      var _a2;
      if (void 0 !== t2) {
        const e2 = this.constructor, h2 = this[t2];
        if (i2 ?? (i2 = e2.getPropertyOptions(t2)), !((i2.hasChanged ?? f$1)(h2, s2) || i2.useDefault && i2.reflect && h2 === ((_a2 = this._$Ej) == null ? void 0 : _a2.get(t2)) && !this.hasAttribute(e2._$Eu(t2, i2)))) return;
        this.C(t2, s2, i2);
      }
      false === this.isUpdatePending && (this._$ES = this._$EP());
    }
    C(t2, s2, { useDefault: i2, reflect: e2, wrapped: h2 }, r2) {
      i2 && !(this._$Ej ?? (this._$Ej = /* @__PURE__ */ new Map())).has(t2) && (this._$Ej.set(t2, r2 ?? s2 ?? this[t2]), true !== h2 || void 0 !== r2) || (this._$AL.has(t2) || (this.hasUpdated || i2 || (s2 = void 0), this._$AL.set(t2, s2)), true === e2 && this._$Em !== t2 && (this._$Eq ?? (this._$Eq = /* @__PURE__ */ new Set())).add(t2));
    }
    async _$EP() {
      this.isUpdatePending = true;
      try {
        await this._$ES;
      } catch (t3) {
        Promise.reject(t3);
      }
      const t2 = this.scheduleUpdate();
      return null != t2 && await t2, !this.isUpdatePending;
    }
    scheduleUpdate() {
      return this.performUpdate();
    }
    performUpdate() {
      var _a2;
      if (!this.isUpdatePending) return;
      if (!this.hasUpdated) {
        if (this.renderRoot ?? (this.renderRoot = this.createRenderRoot()), this._$Ep) {
          for (const [t4, s3] of this._$Ep) this[t4] = s3;
          this._$Ep = void 0;
        }
        const t3 = this.constructor.elementProperties;
        if (t3.size > 0) for (const [s3, i2] of t3) {
          const { wrapped: t4 } = i2, e2 = this[s3];
          true !== t4 || this._$AL.has(s3) || void 0 === e2 || this.C(s3, void 0, i2, e2);
        }
      }
      let t2 = false;
      const s2 = this._$AL;
      try {
        t2 = this.shouldUpdate(s2), t2 ? (this.willUpdate(s2), (_a2 = this._$EO) == null ? void 0 : _a2.forEach(((t3) => {
          var _a3;
          return (_a3 = t3.hostUpdate) == null ? void 0 : _a3.call(t3);
        })), this.update(s2)) : this._$EM();
      } catch (s3) {
        throw t2 = false, this._$EM(), s3;
      }
      t2 && this._$AE(s2);
    }
    willUpdate(t2) {
    }
    _$AE(t2) {
      var _a2;
      (_a2 = this._$EO) == null ? void 0 : _a2.forEach(((t3) => {
        var _a3;
        return (_a3 = t3.hostUpdated) == null ? void 0 : _a3.call(t3);
      })), this.hasUpdated || (this.hasUpdated = true, this.firstUpdated(t2)), this.updated(t2);
    }
    _$EM() {
      this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = false;
    }
    get updateComplete() {
      return this.getUpdateComplete();
    }
    getUpdateComplete() {
      return this._$ES;
    }
    shouldUpdate(t2) {
      return true;
    }
    update(t2) {
      this._$Eq && (this._$Eq = this._$Eq.forEach(((t3) => this._$ET(t3, this[t3])))), this._$EM();
    }
    updated(t2) {
    }
    firstUpdated(t2) {
    }
  };
  y$1.elementStyles = [], y$1.shadowRootOptions = { mode: "open" }, y$1[d$1("elementProperties")] = /* @__PURE__ */ new Map(), y$1[d$1("finalized")] = /* @__PURE__ */ new Map(), p$1 == null ? void 0 : p$1({ ReactiveElement: y$1 }), (a$1.reactiveElementVersions ?? (a$1.reactiveElementVersions = [])).push("2.1.1");
  /**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   */
  const o$3 = { attribute: true, type: String, converter: u$1, reflect: false, hasChanged: f$1 }, r$3 = (t2 = o$3, e2, r2) => {
    const { kind: n2, metadata: i2 } = r2;
    let s2 = globalThis.litPropertyMetadata.get(i2);
    if (void 0 === s2 && globalThis.litPropertyMetadata.set(i2, s2 = /* @__PURE__ */ new Map()), "setter" === n2 && ((t2 = Object.create(t2)).wrapped = true), s2.set(r2.name, t2), "accessor" === n2) {
      const { name: o2 } = r2;
      return { set(r3) {
        const n3 = e2.get.call(this);
        e2.set.call(this, r3), this.requestUpdate(o2, n3, t2);
      }, init(e3) {
        return void 0 !== e3 && this.C(o2, void 0, t2, e3), e3;
      } };
    }
    if ("setter" === n2) {
      const { name: o2 } = r2;
      return function(r3) {
        const n3 = this[o2];
        e2.call(this, r3), this.requestUpdate(o2, n3, t2);
      };
    }
    throw Error("Unsupported decorator location: " + n2);
  };
  function n$1(t2) {
    return (e2, o2) => "object" == typeof o2 ? r$3(t2, e2, o2) : ((t3, e3, o3) => {
      const r2 = e3.hasOwnProperty(o3);
      return e3.constructor.createProperty(o3, t3), r2 ? Object.getOwnPropertyDescriptor(e3, o3) : void 0;
    })(t2, e2, o2);
  }
  /**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   */
  function r$2(r2) {
    return n$1({ ...r2, state: true, attribute: false });
  }
  const customDoclingAnnotationElements = [];
  function customDoclingAnnotationElement(tagName) {
    const decorator = t$2(tagName);
    return function(target, context) {
      customDoclingAnnotationElements.push(
        target
      );
      return decorator(target, context);
    };
  }
  /**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   */
  const t = globalThis, i$2 = t.trustedTypes, s$1 = i$2 ? i$2.createPolicy("lit-html", { createHTML: (t2) => t2 }) : void 0, e = "$lit$", h$1 = `lit$${Math.random().toFixed(9).slice(2)}$`, o$2 = "?" + h$1, n = `<${o$2}>`, r$1 = document, l = () => r$1.createComment(""), c = (t2) => null === t2 || "object" != typeof t2 && "function" != typeof t2, a = Array.isArray, u = (t2) => a(t2) || "function" == typeof (t2 == null ? void 0 : t2[Symbol.iterator]), d = "[ 	\n\f\r]", f = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, v = /-->/g, _ = />/g, m = RegExp(`>|${d}(?:([^\\s"'>=/]+)(${d}*=${d}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), p = /'/g, g = /"/g, $ = /^(?:script|style|textarea|title)$/i, y = (t2) => (i2, ...s2) => ({ _$litType$: t2, strings: i2, values: s2 }), x = y(1), b = y(2), T = Symbol.for("lit-noChange"), E = Symbol.for("lit-nothing"), A = /* @__PURE__ */ new WeakMap(), C = r$1.createTreeWalker(r$1, 129);
  function P(t2, i2) {
    if (!a(t2) || !t2.hasOwnProperty("raw")) throw Error("invalid template strings array");
    return void 0 !== s$1 ? s$1.createHTML(i2) : i2;
  }
  const V = (t2, i2) => {
    const s2 = t2.length - 1, o2 = [];
    let r2, l2 = 2 === i2 ? "<svg>" : 3 === i2 ? "<math>" : "", c2 = f;
    for (let i3 = 0; i3 < s2; i3++) {
      const s3 = t2[i3];
      let a2, u2, d2 = -1, y2 = 0;
      for (; y2 < s3.length && (c2.lastIndex = y2, u2 = c2.exec(s3), null !== u2); ) y2 = c2.lastIndex, c2 === f ? "!--" === u2[1] ? c2 = v : void 0 !== u2[1] ? c2 = _ : void 0 !== u2[2] ? ($.test(u2[2]) && (r2 = RegExp("</" + u2[2], "g")), c2 = m) : void 0 !== u2[3] && (c2 = m) : c2 === m ? ">" === u2[0] ? (c2 = r2 ?? f, d2 = -1) : void 0 === u2[1] ? d2 = -2 : (d2 = c2.lastIndex - u2[2].length, a2 = u2[1], c2 = void 0 === u2[3] ? m : '"' === u2[3] ? g : p) : c2 === g || c2 === p ? c2 = m : c2 === v || c2 === _ ? c2 = f : (c2 = m, r2 = void 0);
      const x2 = c2 === m && t2[i3 + 1].startsWith("/>") ? " " : "";
      l2 += c2 === f ? s3 + n : d2 >= 0 ? (o2.push(a2), s3.slice(0, d2) + e + s3.slice(d2) + h$1 + x2) : s3 + h$1 + (-2 === d2 ? i3 : x2);
    }
    return [P(t2, l2 + (t2[s2] || "<?>") + (2 === i2 ? "</svg>" : 3 === i2 ? "</math>" : "")), o2];
  };
  class N {
    constructor({ strings: t2, _$litType$: s2 }, n2) {
      let r2;
      this.parts = [];
      let c2 = 0, a2 = 0;
      const u2 = t2.length - 1, d2 = this.parts, [f2, v2] = V(t2, s2);
      if (this.el = N.createElement(f2, n2), C.currentNode = this.el.content, 2 === s2 || 3 === s2) {
        const t3 = this.el.content.firstChild;
        t3.replaceWith(...t3.childNodes);
      }
      for (; null !== (r2 = C.nextNode()) && d2.length < u2; ) {
        if (1 === r2.nodeType) {
          if (r2.hasAttributes()) for (const t3 of r2.getAttributeNames()) if (t3.endsWith(e)) {
            const i2 = v2[a2++], s3 = r2.getAttribute(t3).split(h$1), e2 = /([.?@])?(.*)/.exec(i2);
            d2.push({ type: 1, index: c2, name: e2[2], strings: s3, ctor: "." === e2[1] ? H : "?" === e2[1] ? I : "@" === e2[1] ? L : k }), r2.removeAttribute(t3);
          } else t3.startsWith(h$1) && (d2.push({ type: 6, index: c2 }), r2.removeAttribute(t3));
          if ($.test(r2.tagName)) {
            const t3 = r2.textContent.split(h$1), s3 = t3.length - 1;
            if (s3 > 0) {
              r2.textContent = i$2 ? i$2.emptyScript : "";
              for (let i2 = 0; i2 < s3; i2++) r2.append(t3[i2], l()), C.nextNode(), d2.push({ type: 2, index: ++c2 });
              r2.append(t3[s3], l());
            }
          }
        } else if (8 === r2.nodeType) if (r2.data === o$2) d2.push({ type: 2, index: c2 });
        else {
          let t3 = -1;
          for (; -1 !== (t3 = r2.data.indexOf(h$1, t3 + 1)); ) d2.push({ type: 7, index: c2 }), t3 += h$1.length - 1;
        }
        c2++;
      }
    }
    static createElement(t2, i2) {
      const s2 = r$1.createElement("template");
      return s2.innerHTML = t2, s2;
    }
  }
  function S(t2, i2, s2 = t2, e2) {
    var _a2, _b;
    if (i2 === T) return i2;
    let h2 = void 0 !== e2 ? (_a2 = s2._$Co) == null ? void 0 : _a2[e2] : s2._$Cl;
    const o2 = c(i2) ? void 0 : i2._$litDirective$;
    return (h2 == null ? void 0 : h2.constructor) !== o2 && ((_b = h2 == null ? void 0 : h2._$AO) == null ? void 0 : _b.call(h2, false), void 0 === o2 ? h2 = void 0 : (h2 = new o2(t2), h2._$AT(t2, s2, e2)), void 0 !== e2 ? (s2._$Co ?? (s2._$Co = []))[e2] = h2 : s2._$Cl = h2), void 0 !== h2 && (i2 = S(t2, h2._$AS(t2, i2.values), h2, e2)), i2;
  }
  class M {
    constructor(t2, i2) {
      this._$AV = [], this._$AN = void 0, this._$AD = t2, this._$AM = i2;
    }
    get parentNode() {
      return this._$AM.parentNode;
    }
    get _$AU() {
      return this._$AM._$AU;
    }
    u(t2) {
      const { el: { content: i2 }, parts: s2 } = this._$AD, e2 = ((t2 == null ? void 0 : t2.creationScope) ?? r$1).importNode(i2, true);
      C.currentNode = e2;
      let h2 = C.nextNode(), o2 = 0, n2 = 0, l2 = s2[0];
      for (; void 0 !== l2; ) {
        if (o2 === l2.index) {
          let i3;
          2 === l2.type ? i3 = new R(h2, h2.nextSibling, this, t2) : 1 === l2.type ? i3 = new l2.ctor(h2, l2.name, l2.strings, this, t2) : 6 === l2.type && (i3 = new z(h2, this, t2)), this._$AV.push(i3), l2 = s2[++n2];
        }
        o2 !== (l2 == null ? void 0 : l2.index) && (h2 = C.nextNode(), o2++);
      }
      return C.currentNode = r$1, e2;
    }
    p(t2) {
      let i2 = 0;
      for (const s2 of this._$AV) void 0 !== s2 && (void 0 !== s2.strings ? (s2._$AI(t2, s2, i2), i2 += s2.strings.length - 2) : s2._$AI(t2[i2])), i2++;
    }
  }
  class R {
    get _$AU() {
      var _a2;
      return ((_a2 = this._$AM) == null ? void 0 : _a2._$AU) ?? this._$Cv;
    }
    constructor(t2, i2, s2, e2) {
      this.type = 2, this._$AH = E, this._$AN = void 0, this._$AA = t2, this._$AB = i2, this._$AM = s2, this.options = e2, this._$Cv = (e2 == null ? void 0 : e2.isConnected) ?? true;
    }
    get parentNode() {
      let t2 = this._$AA.parentNode;
      const i2 = this._$AM;
      return void 0 !== i2 && 11 === (t2 == null ? void 0 : t2.nodeType) && (t2 = i2.parentNode), t2;
    }
    get startNode() {
      return this._$AA;
    }
    get endNode() {
      return this._$AB;
    }
    _$AI(t2, i2 = this) {
      t2 = S(this, t2, i2), c(t2) ? t2 === E || null == t2 || "" === t2 ? (this._$AH !== E && this._$AR(), this._$AH = E) : t2 !== this._$AH && t2 !== T && this._(t2) : void 0 !== t2._$litType$ ? this.$(t2) : void 0 !== t2.nodeType ? this.T(t2) : u(t2) ? this.k(t2) : this._(t2);
    }
    O(t2) {
      return this._$AA.parentNode.insertBefore(t2, this._$AB);
    }
    T(t2) {
      this._$AH !== t2 && (this._$AR(), this._$AH = this.O(t2));
    }
    _(t2) {
      this._$AH !== E && c(this._$AH) ? this._$AA.nextSibling.data = t2 : this.T(r$1.createTextNode(t2)), this._$AH = t2;
    }
    $(t2) {
      var _a2;
      const { values: i2, _$litType$: s2 } = t2, e2 = "number" == typeof s2 ? this._$AC(t2) : (void 0 === s2.el && (s2.el = N.createElement(P(s2.h, s2.h[0]), this.options)), s2);
      if (((_a2 = this._$AH) == null ? void 0 : _a2._$AD) === e2) this._$AH.p(i2);
      else {
        const t3 = new M(e2, this), s3 = t3.u(this.options);
        t3.p(i2), this.T(s3), this._$AH = t3;
      }
    }
    _$AC(t2) {
      let i2 = A.get(t2.strings);
      return void 0 === i2 && A.set(t2.strings, i2 = new N(t2)), i2;
    }
    k(t2) {
      a(this._$AH) || (this._$AH = [], this._$AR());
      const i2 = this._$AH;
      let s2, e2 = 0;
      for (const h2 of t2) e2 === i2.length ? i2.push(s2 = new R(this.O(l()), this.O(l()), this, this.options)) : s2 = i2[e2], s2._$AI(h2), e2++;
      e2 < i2.length && (this._$AR(s2 && s2._$AB.nextSibling, e2), i2.length = e2);
    }
    _$AR(t2 = this._$AA.nextSibling, i2) {
      var _a2;
      for ((_a2 = this._$AP) == null ? void 0 : _a2.call(this, false, true, i2); t2 !== this._$AB; ) {
        const i3 = t2.nextSibling;
        t2.remove(), t2 = i3;
      }
    }
    setConnected(t2) {
      var _a2;
      void 0 === this._$AM && (this._$Cv = t2, (_a2 = this._$AP) == null ? void 0 : _a2.call(this, t2));
    }
  }
  class k {
    get tagName() {
      return this.element.tagName;
    }
    get _$AU() {
      return this._$AM._$AU;
    }
    constructor(t2, i2, s2, e2, h2) {
      this.type = 1, this._$AH = E, this._$AN = void 0, this.element = t2, this.name = i2, this._$AM = e2, this.options = h2, s2.length > 2 || "" !== s2[0] || "" !== s2[1] ? (this._$AH = Array(s2.length - 1).fill(new String()), this.strings = s2) : this._$AH = E;
    }
    _$AI(t2, i2 = this, s2, e2) {
      const h2 = this.strings;
      let o2 = false;
      if (void 0 === h2) t2 = S(this, t2, i2, 0), o2 = !c(t2) || t2 !== this._$AH && t2 !== T, o2 && (this._$AH = t2);
      else {
        const e3 = t2;
        let n2, r2;
        for (t2 = h2[0], n2 = 0; n2 < h2.length - 1; n2++) r2 = S(this, e3[s2 + n2], i2, n2), r2 === T && (r2 = this._$AH[n2]), o2 || (o2 = !c(r2) || r2 !== this._$AH[n2]), r2 === E ? t2 = E : t2 !== E && (t2 += (r2 ?? "") + h2[n2 + 1]), this._$AH[n2] = r2;
      }
      o2 && !e2 && this.j(t2);
    }
    j(t2) {
      t2 === E ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, t2 ?? "");
    }
  }
  class H extends k {
    constructor() {
      super(...arguments), this.type = 3;
    }
    j(t2) {
      this.element[this.name] = t2 === E ? void 0 : t2;
    }
  }
  class I extends k {
    constructor() {
      super(...arguments), this.type = 4;
    }
    j(t2) {
      this.element.toggleAttribute(this.name, !!t2 && t2 !== E);
    }
  }
  class L extends k {
    constructor(t2, i2, s2, e2, h2) {
      super(t2, i2, s2, e2, h2), this.type = 5;
    }
    _$AI(t2, i2 = this) {
      if ((t2 = S(this, t2, i2, 0) ?? E) === T) return;
      const s2 = this._$AH, e2 = t2 === E && s2 !== E || t2.capture !== s2.capture || t2.once !== s2.once || t2.passive !== s2.passive, h2 = t2 !== E && (s2 === E || e2);
      e2 && this.element.removeEventListener(this.name, this, s2), h2 && this.element.addEventListener(this.name, this, t2), this._$AH = t2;
    }
    handleEvent(t2) {
      var _a2;
      "function" == typeof this._$AH ? this._$AH.call(((_a2 = this.options) == null ? void 0 : _a2.host) ?? this.element, t2) : this._$AH.handleEvent(t2);
    }
  }
  class z {
    constructor(t2, i2, s2) {
      this.element = t2, this.type = 6, this._$AN = void 0, this._$AM = i2, this.options = s2;
    }
    get _$AU() {
      return this._$AM._$AU;
    }
    _$AI(t2) {
      S(this, t2);
    }
  }
  const j = t.litHtmlPolyfillSupport;
  j == null ? void 0 : j(N, R), (t.litHtmlVersions ?? (t.litHtmlVersions = [])).push("3.3.1");
  const B = (t2, i2, s2) => {
    const e2 = (s2 == null ? void 0 : s2.renderBefore) ?? i2;
    let h2 = e2._$litPart$;
    if (void 0 === h2) {
      const t3 = (s2 == null ? void 0 : s2.renderBefore) ?? null;
      e2._$litPart$ = h2 = new R(i2.insertBefore(l(), t3), t3, void 0, s2 ?? {});
    }
    return h2._$AI(t2), h2;
  };
  /**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   */
  const s = globalThis;
  let i$1 = class i extends y$1 {
    constructor() {
      super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
    }
    createRenderRoot() {
      var _a2;
      const t2 = super.createRenderRoot();
      return (_a2 = this.renderOptions).renderBefore ?? (_a2.renderBefore = t2.firstChild), t2;
    }
    update(t2) {
      const r2 = this.render();
      this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(t2), this._$Do = B(r2, this.renderRoot, this.renderOptions);
    }
    connectedCallback() {
      var _a2;
      super.connectedCallback(), (_a2 = this._$Do) == null ? void 0 : _a2.setConnected(true);
    }
    disconnectedCallback() {
      var _a2;
      super.disconnectedCallback(), (_a2 = this._$Do) == null ? void 0 : _a2.setConnected(false);
    }
    render() {
      return T;
    }
  };
  i$1._$litElement$ = true, i$1["finalized"] = true, (_a = s.litElementHydrateSupport) == null ? void 0 : _a.call(s, { LitElement: i$1 });
  const o$1 = s.litElementPolyfillSupport;
  o$1 == null ? void 0 : o$1({ LitElement: i$1 });
  (s.litElementVersions ?? (s.litElementVersions = [])).push("4.2.1");
  var __defProp$9 = Object.defineProperty;
  var __decorateClass$f = (decorators, target, key, kind) => {
    var result = void 0;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = decorator(target, key, result) || result;
    if (result) __defProp$9(target, key, result);
    return result;
  };
  class DoclingAnnotationElement extends i$1 {
    render() {
      if (this.annotation && this.item && this.page && this.canDrawAnnotation(this.annotation) && this.canDrawItem(this.item)) {
        return this.renderAnnotation(
          this.annotation,
          this.item,
          this.page,
          this.prov
        );
      }
    }
  }
  __decorateClass$f([
    n$1({ attribute: false })
  ], DoclingAnnotationElement.prototype, "annotation");
  __decorateClass$f([
    n$1({ attribute: false })
  ], DoclingAnnotationElement.prototype, "item");
  __decorateClass$f([
    n$1({ attribute: false })
  ], DoclingAnnotationElement.prototype, "page");
  __decorateClass$f([
    n$1({ attribute: false })
  ], DoclingAnnotationElement.prototype, "prov");
  function isItemByLabel(...labels) {
    return function(item) {
      return isDocling.DocItem(item) && labels.includes(item.label);
    };
  }
  var isDoclingDocItem = {
    CodeItem: isItemByLabel("code"),
    ListItem: isItemByLabel("list_item"),
    PictureItem: isItemByLabel("chart", "picture"),
    SectionHeaderItem: isItemByLabel("section_header"),
    TableItem: isItemByLabel("document_index", "table"),
    TextItem: isItemByLabel(
      "caption",
      "checkbox_selected",
      "checkbox_unselected",
      "footnote",
      "page_footer",
      "page_header",
      "paragraph",
      "reference",
      "text"
    )
  };
  function isPictureAnnotationByKind(...kinds) {
    return function(item) {
      return kinds.includes(item.kind);
    };
  }
  var isDoclingAnnotation = {
    PictureBarChart: isPictureAnnotationByKind("bar_chart_data"),
    PictureClassification: isPictureAnnotationByKind("classification"),
    PictureDescription: isPictureAnnotationByKind("description"),
    PictureMisc: isPictureAnnotationByKind("misc"),
    PictureMolecule: isPictureAnnotationByKind("molecule_data"),
    PictureLineChart: isPictureAnnotationByKind("line_chart_data"),
    PicturePieChart: isPictureAnnotationByKind("pie_chart_data"),
    PictureScatterChart: isPictureAnnotationByKind("scatter_chart_data"),
    PictureStackedBarChart: isPictureAnnotationByKind(
      "stacked_bar_chart_data"
    )
  };
  var isDocling = {
    DocItem(item) {
      return isDocling.NodeItem(item) && !isDocling.GroupItem(item);
    },
    Document(item) {
      return "schema_name" in item && item.schema_name === "DoclingDocument";
    },
    GroupItem(item) {
      return isDocling.NodeItem(item) && (item.self_ref.startsWith("#/groups/") || item.self_ref === "#/body");
    },
    NodeItem(item) {
      return "self_ref" in item;
    },
    ...isDoclingAnnotation,
    ...isDoclingDocItem
  };
  function* iterateDocumentItems(doc, options = {}) {
    if (doc) {
      yield* traverse(options.root ?? doc.body);
    }
    function* traverse(item, level = 0) {
      var _a2;
      if (!isDocling.GroupItem(item) || options.withGroups) {
        if (isDocling.DocItem(item)) {
          if (options.pageNo === void 0 || ((_a2 = item.prov) == null ? void 0 : _a2.some((prov) => prov.page_no === options.pageNo))) {
            yield [item, level];
          }
        } else {
          yield [item, level];
        }
      }
      if (isDocling.PictureItem(item) && !options.traversePictures) {
        return;
      }
      for (const childRef of item.children ?? []) {
        const child = resolveDocumentItem(doc, childRef);
        if (isDocling.NodeItem(child)) {
          yield* traverse(child, level + 1);
        }
      }
    }
  }
  function resolveDocumentItem(doc, item) {
    const parts = item.$ref.split("/").slice(1);
    return parts.reduce(
      (item2, p2) => item2[p2],
      doc
    );
  }
  var __defProp$8 = Object.defineProperty;
  var __getOwnPropDesc$d = Object.getOwnPropertyDescriptor;
  var __decorateClass$e = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$d(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = (kind ? decorator(target, key, result) : decorator(result)) || result;
    if (kind && result) __defProp$8(target, key, result);
    return result;
  };
  exports2.AnnotationPictureClassification = class AnnotationPictureClassification extends DoclingAnnotationElement {
    constructor() {
      super(...arguments);
      this.precision = 2;
    }
    renderAnnotation(annotation, item, page, prov) {
      const classes = annotation.predicted_classes ?? [];
      const threshold = Math.pow(10, -1 * this.precision);
      const topClasses = classes.filter((c2) => threshold < c2.confidence);
      const restClasses = classes.filter((c2) => c2.confidence < threshold);
      const format = (value) => value.toLocaleString(void 0, {
        maximumFractionDigits: this.precision
      });
      return x`<table>
      <thead>
        <tr>
          <th>Class</th>
          <th>Confidence</th>
        </tr>
      </thead>
      <tbody>
        ${topClasses.map(
        ({ class_name, confidence }) => x`<tr>
              <td>${class_name}</td>
              <td>${format(confidence)}</td>
            </tr>`
      )}
        ${restClasses.length === 0 ? E : x`<tr
              class="more"
              title=${restClasses.map((c2) => `${c2.class_name}			${c2.confidence}`).join("\n")}
            >
              <td>${restClasses.length} more</td>
              <td>< ${format(threshold)}</td>
            </tr>`}
      </tbody>
    </table>`;
    }
    canDrawAnnotation(annotation) {
      return isDoclingAnnotation.PictureClassification(annotation);
    }
    canDrawItem(item) {
      return isDoclingDocItem.PictureItem(item);
    }
  };
  exports2.AnnotationPictureClassification.styles = i$4`
    table {
      margin: 0.5rem;
      font-size: inherit;
      line-height: 1.25;
    }

    td,
    th {
      padding: 0 1rem 0 0;
    }

    th {
      font-weight: bold;
      text-align: left;
    }

    tr.more td {
      padding-top: 0.25rem;
      color: gray;
    }
  `;
  __decorateClass$e([
    n$1()
  ], exports2.AnnotationPictureClassification.prototype, "precision", 2);
  exports2.AnnotationPictureClassification = __decorateClass$e([
    customDoclingAnnotationElement("docling-picture-classification")
  ], exports2.AnnotationPictureClassification);
  var __getOwnPropDesc$c = Object.getOwnPropertyDescriptor;
  var __decorateClass$d = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$c(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = decorator(result) || result;
    return result;
  };
  exports2.AnnotationPictureDescription = class AnnotationPictureDescription extends DoclingAnnotationElement {
    renderAnnotation(annotation, item, page, prov) {
      return x`<p><span>Description</span>${annotation.text}</p>`;
    }
    canDrawAnnotation(annotation) {
      return isDoclingAnnotation.PictureDescription(annotation);
    }
    canDrawItem(item) {
      return isDoclingDocItem.PictureItem(item);
    }
  };
  exports2.AnnotationPictureDescription.styles = i$4`
    p {
      margin: 0.5rem;
      font-size: inherit;
      line-height: 1.25;
      white-space: pre-line;
    }

    span {
      padding-right: 0.5rem;
      font-weight: bold;
    }
  `;
  exports2.AnnotationPictureDescription = __decorateClass$d([
    customDoclingAnnotationElement("docling-picture-description")
  ], exports2.AnnotationPictureDescription);
  const customDoclingItemElements = [];
  function customDoclingItemElement(tagName) {
    const decorator = t$2(tagName);
    return function(target, context) {
      customDoclingItemElements.push(target);
      return decorator(target, context);
    };
  }
  var __defProp$7 = Object.defineProperty;
  var __decorateClass$c = (decorators, target, key, kind) => {
    var result = void 0;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = decorator(target, key, result) || result;
    if (result) __defProp$7(target, key, result);
    return result;
  };
  class DoclingItemElement extends i$1 {
    render() {
      if (this.item && this.page && this.canDrawItem(this.item)) {
        return this.renderItem(this.item, this.page, this.prov);
      }
    }
  }
  __decorateClass$c([
    n$1({ attribute: false })
  ], DoclingItemElement.prototype, "item");
  __decorateClass$c([
    n$1({ attribute: false })
  ], DoclingItemElement.prototype, "page");
  __decorateClass$c([
    n$1({ attribute: false })
  ], DoclingItemElement.prototype, "prov");
  var __getOwnPropDesc$b = Object.getOwnPropertyDescriptor;
  var __decorateClass$b = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$b(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = decorator(result) || result;
    return result;
  };
  exports2.ItemProvenance = class ItemProvenance extends DoclingItemElement {
    renderItem(item, page) {
      var _a2;
      const { image } = page;
      const prov = (_a2 = item.prov) == null ? void 0 : _a2.find((p2) => {
        var _a3;
        return p2.page_no === ((_a3 = this.page) == null ? void 0 : _a3.page_no);
      });
      if (image && prov) {
        const { width = 1, height = 1 } = this.page.size;
        const { l: l2, r: r2, t: t2, b: b2 } = normalBbox(prov.bbox, page);
        return x`
        <svg
          width=${(r2 - l2) * ((image.size.width ?? 1) / width)}
          viewBox="${l2} ${t2} ${r2 - l2} ${b2 - t2}"
        >
          <image href=${image.uri} width=${width} height=${height} />
        </svg>
      `;
      } else {
        return x`<span>Invalid provenance.</span>`;
      }
    }
    canDrawItem(item) {
      return isDocling.DocItem(item);
    }
  };
  exports2.ItemProvenance.styles = i$4`
    svg {
      max-width: 100%;
    }
  `;
  exports2.ItemProvenance = __decorateClass$b([
    t$2("docling-item-provenance")
  ], exports2.ItemProvenance);
  var __getOwnPropDesc$a = Object.getOwnPropertyDescriptor;
  var __decorateClass$a = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$a(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = decorator(result) || result;
    return result;
  };
  exports2.ItemTable = class ItemTable extends DoclingItemElement {
    checkIfInEditMode() {
      const isEditMode = window.location.pathname.includes("/edit");
      console.log("🔧 checkIfInEditMode - Current pathname:", window.location.pathname);
      console.log("🔧 checkIfInEditMode - Detected edit mode:", isEditMode);
      return isEditMode;
    }
    constructor() {
      super();
      console.log("🔧 ItemTable component constructed");
    }
    handleCellEdit(cell, rowIndex, colIndex, tableIndex, event) {
      if (event) {
        event.stopPropagation();
        event.preventDefault();
      }
      const newText = prompt("Edit cell text:", cell.text);
      if (newText !== null && newText !== cell.text) {
        cell.text = newText;
        const targetRef = `#/tables/${tableIndex}/data/grid/${rowIndex}/${colIndex}/text`;
        console.log("🔧 Cell edit:", {
          tableIndex,
          rowIndex,
          colIndex,
          targetRef,
          oldText: cell.text,
          newText
        });
        this.sendCellUpdate(targetRef, newText);
      }
    }
    sendCellUpdate(targetRef, newText) {
      try {
        const collaborationService = window.documentWebSocketService;
        if (collaborationService && collaborationService.sendDocumentUpdate) {
          console.log("🔧 Sending cell update via collaboration service:", {
            targetRef,
            newText
          });
          collaborationService.sendDocumentUpdate(targetRef, newText);
        } else {
          console.log("🔧 Dispatching cell update event:", {
            targetRef,
            newText
          });
          const event = new CustomEvent("cellUpdate", {
            detail: { targetRef, newText },
            bubbles: true
          });
          if (typeof window !== "undefined") {
            window.dispatchEvent(event);
          }
        }
      } catch (error) {
        console.error("🔧 Error sending cell update:", error);
      }
    }
    getTableIndex() {
      var _a2;
      if ((_a2 = this.item) == null ? void 0 : _a2.self_ref) {
        const match = this.item.self_ref.match(/\/tables\/(\d+)$/);
        if (match) {
          return parseInt(match[1], 10);
        }
      }
      return 0;
    }
    renderItem(item) {
      const coveredCells = /* @__PURE__ */ new Set();
      const ref = item.self_ref ? `#${item.self_ref.replace(/^#\//, "")}` : "";
      const isInEditMode = this.checkIfInEditMode();
      const tableName = item.table_name;
      console.log("=== ITEMTABLE RENDER DEBUG ===");
      console.log("URL path:", window.location.pathname);
      console.log("isInEditMode:", isInEditMode);
      console.log("item.self_ref:", item.self_ref);
      console.log("ref (processed):", ref);
      console.log("tableName from item:", tableName);
      console.log("Full item object:", item);
      console.log("item keys:", Object.keys(item));
      console.log("Typeof item:", typeof item);
      console.log("Item constructor:", item.constructor.name);
      console.log("Item prototype:", Object.getPrototypeOf(item));
      console.log("item.table_name:", item.table_name);
      console.log('item["table_name"]:', item["table_name"]);
      console.log("All enumerable properties:");
      for (const key in item) {
        console.log(`  ${key}:`, item[key]);
      }
      const descriptor = Object.getOwnPropertyDescriptor(item, "table_name");
      console.log("table_name property descriptor:", descriptor);
      console.log("==============================");
      const displayName = isInEditMode ? ref : tableName || ref;
      console.log("Final displayName:", displayName);
      return x`
      <div class="table-container">
        <span class="item-ref">${displayName}</span>
        <table>
          <tbody>
            ${item.data.grid.map(
        (row, rowIndex) => x`<tr>
                  ${row.map((cell, colIndex) => {
          if (!isCovered(cell)) {
            return x`<td
                        class=${cell.column_header || cell.row_header ? "header" : ""} ${isInEditMode ? "editable" : ""}
                        colspan=${cell.col_span ?? 1}
                        rowspan=${cell.row_span ?? 1}
                        @dblclick=${isInEditMode ? (e2) => this.handleCellEdit(cell, rowIndex, colIndex, this.getTableIndex(), e2) : null}
                        title=${isInEditMode ? "Double-click to edit" : ""}
                      >
                        ${cell.text}
                      </td>`;
          }
        })}
                </tr>`
      )}
          </tbody>
        </table>
      </div>
    `;
      function isCovered(cell) {
        const covered = coveredCells.has(
          [cell.start_col_offset_idx, cell.start_row_offset_idx].join()
        );
        if (!covered) {
          for (let x2 = cell.start_col_offset_idx; x2 < cell.end_col_offset_idx; x2++) {
            for (let y2 = cell.start_row_offset_idx; y2 < cell.end_row_offset_idx; y2++) {
              coveredCells.add([x2, y2].join());
            }
          }
        }
        return covered;
      }
    }
    canDrawItem(item) {
      return isDoclingDocItem.TableItem(item);
    }
  };
  exports2.ItemTable.styles = [
    i$4`
      .table-container {
        position: relative;
        min-width: 0;
        max-width: 100%;
        min-height: 0;
        overflow: auto;
      }
      .item-ref {
        display: inline-block;
        padding: 1px 6px;
        background-color: #f5f5ff;
        border-radius: 4px;
        font-size: 0.7em;
        font-family: monospace;
        color: #4a4aff;
        border: 1px solid #e0e0ff;
        white-space: nowrap;
        margin: 2px 2px 6px 0;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
      }
      .item-ref-secondary {
        display: inline-block;
        padding: 1px 6px;
        background-color: #f0f0f0;
        border-radius: 4px;
        font-size: 0.65em;
        font-family: monospace;
        color: #666;
        border: 1px solid #ddd;
        white-space: nowrap;
        margin: 2px 0 6px 0;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
      }
      table {
        border-collapse: collapse;
        font-size: 75%;
        line-height: 1.25;
      }
      td {
        padding: 0.125rem 0.25rem;
        background-color: var(--cds-layer);
        border: 1px solid rgb(220, 220, 220);
        color: black;
        text-decoration: none;
        word-break: normal;
        text-align: left;
      }
      td.header {
        font-weight: bold;
      }
      td.editable {
        cursor: pointer;
        transition: background-color 0.2s ease;
      }
      td.editable:hover {
        background-color: #f0f8ff;
        border-color: #4a90e2;
      }
      td:hover {
        filter: brightness(95%);
      }
      td:target {
        outline: 3px solid blue;
      }
    `
  ];
  exports2.ItemTable = __decorateClass$a([
    customDoclingItemElement("docling-item-table")
  ], exports2.ItemTable);
  var __getOwnPropDesc$9 = Object.getOwnPropertyDescriptor;
  var __decorateClass$9 = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$9(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = decorator(result) || result;
    return result;
  };
  exports2.ItemTemplate = class ItemTemplate extends DoclingItemElement {
    constructor() {
      super(...arguments);
      this.renderItem = Function(
        "item",
        "page",
        `"use strict"; return this.html\`${this.innerHTML}\`;`
      ).bind({ html: x });
    }
    canDrawItem(item) {
      return isDocling.DocItem(item);
    }
  };
  exports2.ItemTemplate = __decorateClass$9([
    t$2("docling-item-template")
  ], exports2.ItemTemplate);
  var __getOwnPropDesc$8 = Object.getOwnPropertyDescriptor;
  var __getProtoOf$1 = Object.getPrototypeOf;
  var __reflectGet$1 = Reflect.get;
  var __decorateClass$8 = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$8(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = decorator(result) || result;
    return result;
  };
  var __superGet$1 = (cls, obj, key) => __reflectGet$1(__getProtoOf$1(cls), key, obj);
  exports2.ItemText = class ItemText extends DoclingItemElement {
    renderItem(item, page, prov) {
      const hClass = isDoclingDocItem.SectionHeaderItem(item) ? "header" : "";
      const ref = item.self_ref ? `#${item.self_ref.replace(/^#\//, "")}` : "";
      if (prov) {
        const { l: l2, r: r2, t: t2, b: b2 } = normalBbox(prov.bbox, page);
        const sizeApprox = Math.sqrt((r2 - l2) * (b2 - t2) / item.text.length);
        const size = Math.min(Math.floor(1.25 * sizeApprox), (b2 - t2) / 1.25);
        const [tl, tu] = prov.charspan ?? [
          0,
          item.text.length
        ];
        const text = item.text.substring(tl, tu);
        return x`
        <div class="item-container">
          <span class="item-ref">${ref}</span>
          <p
            class=${hClass}
            style="font-size: ${size}px; line-height: ${1.25 * size}px"
          >
            ${text}
          </p>
        </div>
      `;
      } else {
        return x`
        <div class="item-container">
          <span class="item-ref">${ref}</span>
          <p class=${hClass}>${item.text}</p>
        </div>
      `;
      }
    }
    canDrawItem(item) {
      return isDoclingDocItem.TextItem(item) || isDoclingDocItem.SectionHeaderItem(item) || isDoclingDocItem.ListItem(item);
    }
  };
  exports2.ItemText.styles = [
    __superGet$1(exports2.ItemText, exports2.ItemText, "styles") ?? [],
    i$4`
      .item-container {
        display: flex;
        align-items: flex-start;
        gap: 0.5em;
      }
      .item-ref {
        display: inline-block;
        padding: 1px 6px;
        background-color: #f5f5ff;
        border-radius: 4px;
        font-size: 0.7em;
        font-family: monospace;
        color: #4a4aff;
        border: 1px solid #e0e0ff;
        white-space: nowrap;
        margin: 2px 0;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
        align-self: flex-start;
      }
      p {
        margin: 0;
        overflow-wrap: anywhere;
        font-size: 1rem;
        line-height: 1.25rem;
      }
      .header {
        font-weight: bold;
      }
    `
  ];
  exports2.ItemText = __decorateClass$8([
    customDoclingItemElement("docling-item-text")
  ], exports2.ItemText);
  var __defProp$6 = Object.defineProperty;
  var __getOwnPropDesc$7 = Object.getOwnPropertyDescriptor;
  var __decorateClass$7 = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$7(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = (kind ? decorator(target, key, result) : decorator(result)) || result;
    if (kind && result) __defProp$6(target, key, result);
    return result;
  };
  exports2.ItemView = class ItemView extends DoclingItemElement {
    get itemChildren() {
      return Array.from(this.childNodes ?? []).filter(
        (c2) => c2 instanceof DoclingItemElement
      );
    }
    get annotationChildren() {
      return Array.from(this.childNodes).filter(
        (c2) => c2 instanceof DoclingAnnotationElement
      );
    }
    get isCustomized() {
      return this.itemChildren.length > 0 || this.annotationChildren.length > 0;
    }
    renderItem(item, page, prov) {
      const shadowElements = [];
      const isCustomized = this.isCustomized;
      if (isCustomized) {
        this.itemChildren.filter((c2) => c2.canDrawItem(item)).forEach((c2) => shadowElements.push(c2));
      } else {
        customDoclingItemElements.filter((el) => el.prototype.canDrawItem(item)).forEach((el) => shadowElements.push(new el()));
      }
      const annotations = item.annotations ?? [];
      for (const ann of annotations) {
        const annElements = [];
        if (isCustomized) {
          this.annotationChildren.filter((c2) => c2.canDrawItem(c2) && c2.canDrawAnnotation(ann)).forEach(
            (c2) => annElements.push(c2.cloneNode(true))
          );
        } else {
          customDoclingAnnotationElements.filter(
            (el) => el.prototype.canDrawItem(item) && el.prototype.canDrawAnnotation(ann)
          ).forEach((el) => annElements.push(new el()));
        }
        for (const el of annElements) {
          el.annotation = ann;
        }
        shadowElements.push(...annElements);
      }
      for (const el of shadowElements) {
        el.item = item;
        el.page = page;
        el.prov = prov;
      }
      return x`${shadowElements}`;
    }
    canDrawItem(item) {
      if (isDocling.DocItem(item) && this.isCustomized) {
        return this.itemChildren.some((c2) => c2.canDrawItem(item)) || this.annotationChildren.some(
          (c2) => {
            var _a2;
            return c2.canDrawItem(item) && ((_a2 = item.annotations) == null ? void 0 : _a2.some((a2) => c2.canDrawAnnotation(a2)));
          }
        );
      } else {
        return customDoclingItemElements.some((el) => el.prototype.canDrawItem(item)) || customDoclingAnnotationElements.some(
          (el) => {
            var _a2;
            return el.prototype.canDrawItem(item) && ((_a2 = item.annotations) == null ? void 0 : _a2.some(
              (a2) => el.prototype.canDrawAnnotation(a2)
            ));
          }
        );
      }
    }
  };
  exports2.ItemView.styles = i$4`
    /* Base styles for ItemView */
  `;
  exports2.ItemView = __decorateClass$7([
    t$2("docling-view")
  ], exports2.ItemView);
  exports2.ItemOverlay = class ItemOverlay extends exports2.ItemView {
    constructor() {
      super(...arguments);
      this.type = "overlay";
    }
  };
  exports2.ItemOverlay = __decorateClass$7([
    t$2("docling-overlay")
  ], exports2.ItemOverlay);
  exports2.ItemTooltip = class ItemTooltip extends exports2.ItemView {
    constructor() {
      super(...arguments);
      this.type = "tooltip";
    }
  };
  exports2.ItemTooltip = __decorateClass$7([
    t$2("docling-tooltip")
  ], exports2.ItemTooltip);
  exports2.ItemModal = class ItemModal extends exports2.ItemView {
    constructor() {
      super(...arguments);
      this.type = "modal";
      this.isOpen = false;
      this.modifiedData = /* @__PURE__ */ new Map();
      this.lastSaveTimestamp = 0;
      this.saveDebounceMs = 1e3;
      this.textDebounceTimeout = null;
      this.lastTextValue = "";
      this.handleBackdropClick = (e2) => {
        if (e2.target === e2.currentTarget) {
          this.handleClose();
        }
      };
    }
    render() {
      if (!this.isOpen || !this.item) {
        return x``;
      }
      return x`
      <div class="modal-backdrop" @click=${this.handleBackdropClick}>
        <div class="modal-content" @click=${(e2) => e2.stopPropagation()}>
          <div class="modal-header">
            <h2>Edit Content</h2>
            <button class="modal-close" @click=${this.handleClose}>×</button>
          </div>
          <div class="modal-body">
            ${this.renderEditableContent(this.item)}
          </div>
          <!-- Removed modal-footer and all buttons -->
        </div>
      </div>
    `;
    }
    renderItem(item, page, prov) {
      isDoclingDocItem.TextItem(item);
      isDoclingDocItem.TableItem(item);
      return x`
      <div class="modal-backdrop" @click=${this.handleBackdropClick}>
        <div class="modal-content" @click=${(e2) => e2.stopPropagation()}>
          <div class="modal-header">
            <h2>Edit Content</h2>
            <button class="modal-close" @click=${this.handleClose}>×</button>
          </div>
          <div class="modal-body">
            ${this.renderEditableContent(item)}
          </div>
          <!-- Removed modal-footer and all buttons -->
        </div>
      </div>
    `;
    }
    renderEditableContent(item) {
      if (isDoclingDocItem.TextItem(item)) {
        return x`
        <div class="editable-text">
          <textarea
            .value=${item.text || ""}
            @input=${(e2) => this.handleTextInput(item, e2)}
            placeholder="Enter your text content here..."
          ></textarea>
        </div>
      `;
      } else if (isDoclingDocItem.TableItem(item)) {
        return x`
        <div class="editable-table">
          <div class="table-editor">
            ${item.data.grid.map(
          (row, rowIndex) => x`<div class="table-row">
                ${row.map(
            (cell, cellIndex) => x`<input
                    type="text"
                    .value=${cell.text || ""}
                    @blur=${(e2) => this.handleTableCellBlur(item, rowIndex, cellIndex, e2)}
                    class="table-cell-input"
                    placeholder="Cell content"
                  />`
          )}
              </div>`
        )}
          </div>
        </div>
      `;
      } else {
        return x`
        <div class="editable-text">
          <textarea
            .value=${item.text || "No editable content available"}
            @input=${(e2) => this.updateItemData(
          item.self_ref,
          "text",
          e2.target.value
        )}
            placeholder="Enter your content here..."
          ></textarea>
        </div>
      `;
      }
    }
    handleTextInput(item, e2) {
      const value = e2.target.value;
      this.lastTextValue = value;
      if (this.textDebounceTimeout) clearTimeout(this.textDebounceTimeout);
      this.textDebounceTimeout = setTimeout(() => {
        this.sendTextUpdate(item, value);
      }, 1e3);
    }
    async sendTextUpdate(item, value) {
      const targetRef = `${item.self_ref}/text`;
      const newData = value;
      const updateEvent = new CustomEvent("docling-modal-autosave", {
        detail: {
          targetRef,
          newData,
          timestamp: Date.now()
        },
        bubbles: true,
        composed: true
      });
      this.dispatchEvent(updateEvent);
    }
    handleTableCellInput(item, rowIndex, cellIndex, e2) {
      const value = e2.target.value;
      this.updateTableCell(item.self_ref, rowIndex, cellIndex, value);
      const targetRef = `${item.self_ref}/data/grid/${rowIndex}/${cellIndex}/text`;
      const newData = value;
      const updateEvent = new CustomEvent("docling-modal-autosave", {
        detail: {
          targetRef,
          newData,
          timestamp: Date.now()
        },
        bubbles: true,
        composed: true
      });
      this.dispatchEvent(updateEvent);
    }
    // Add this new method for blur handling
    handleTableCellBlur(item, rowIndex, cellIndex, e2) {
      const value = e2.target.value;
      const targetRef = `${item.self_ref}/data/grid/${rowIndex}/${cellIndex}/text`;
      const newData = value;
      const updateEvent = new CustomEvent("docling-modal-autosave", {
        detail: {
          targetRef,
          newData,
          timestamp: Date.now()
        },
        bubbles: true,
        composed: true
      });
      this.dispatchEvent(updateEvent);
    }
    updateItemData(selfRef, field, value) {
      if (!this.modifiedData.has(selfRef)) {
        this.modifiedData.set(selfRef, {});
      }
      const itemData = this.modifiedData.get(selfRef);
      itemData[field] = value;
    }
    updateTableCell(selfRef, rowIndex, cellIndex, value) {
      if (!this.modifiedData.has(selfRef)) {
        this.modifiedData.set(selfRef, { tableData: {} });
      }
      const itemData = this.modifiedData.get(selfRef);
      if (!itemData.tableData) itemData.tableData = {};
      if (!itemData.tableData[rowIndex]) itemData.tableData[rowIndex] = {};
      itemData.tableData[rowIndex][cellIndex] = value;
    }
    updateAnnotationData(selfRef, annotationType, field, value) {
      if (!this.modifiedData.has(selfRef)) {
        this.modifiedData.set(selfRef, { annotations: {} });
      }
      const itemData = this.modifiedData.get(selfRef);
      if (!itemData.annotations) itemData.annotations = {};
      if (!itemData.annotations[annotationType]) itemData.annotations[annotationType] = {};
      itemData.annotations[annotationType][field] = value;
    }
    updateClassificationData(selfRef, classIndex, field, value) {
      if (!this.modifiedData.has(selfRef)) {
        this.modifiedData.set(selfRef, { annotations: { classification: { predicted_classes: [] } } });
      }
      const itemData = this.modifiedData.get(selfRef);
      if (!itemData.annotations) itemData.annotations = {};
      if (!itemData.annotations.classification) itemData.annotations.classification = { predicted_classes: [] };
      if (!itemData.annotations.classification.predicted_classes[classIndex]) {
        itemData.annotations.classification.predicted_classes[classIndex] = {};
      }
      itemData.annotations.classification.predicted_classes[classIndex][field] = value;
    }
    handleSave(item) {
      var _a2;
      const modifications = this.modifiedData.get(item.self_ref);
      if (modifications) {
        const currentTime = Date.now();
        if (currentTime - this.lastSaveTimestamp < this.saveDebounceMs) {
          console.log("=== DUPLICATE SAVE PREVENTED ===");
          console.log("Last save was", currentTime - this.lastSaveTimestamp, "ms ago, skipping duplicate");
          this.handleClose();
          return;
        }
        this.lastSaveTimestamp = currentTime;
        console.log("=== CUSTOM MODAL SAVE TRIGGERED ===");
        console.log("Saving modifications for item:", item.self_ref, modifications);
        (_a2 = this.onSave) == null ? void 0 : _a2.call(this, item, modifications);
        const saveEvent = new CustomEvent("docling-modal-save", {
          detail: {
            targetRef: item.self_ref,
            originalItem: item,
            modifications,
            timestamp: currentTime,
            deduplicationId: `${item.self_ref}-${currentTime}`
          },
          bubbles: true,
          composed: true
        });
        console.log("=== DISPATCHING SINGLE MODAL SAVE EVENT ===");
        console.log("Event detail:", saveEvent.detail);
        this.dispatchEvent(saveEvent);
        console.log("=== SINGLE DISPATCH COMPLETED ===");
      }
      this.handleClose();
    }
    openModal(targetRef, originalItem) {
      console.log("=== ITEM MODAL OPENING ===");
      console.log("targetRef:", targetRef);
      console.log("originalItem:", originalItem);
      this.item = originalItem;
      this.isOpen = true;
      this.updateComplete.then(() => {
        var _a2;
        const textarea = (_a2 = this.shadowRoot) == null ? void 0 : _a2.querySelector("textarea");
        if (textarea) {
          textarea.focus();
          textarea.select();
        }
      });
    }
    handleClose() {
      var _a2;
      this.isOpen = false;
      this.modifiedData.clear();
      (_a2 = this.onClose) == null ? void 0 : _a2.call(this);
    }
    handleBackdropClick(e2) {
      if (e2.target === e2.currentTarget) {
        this.handleClose();
      }
    }
  };
  exports2.ItemModal.styles = i$4`
    ${exports2.ItemView.styles}

    .modal-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background-color: hsl(0 0% 0% / 0.8);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 50;
      backdrop-filter: blur(4px);
    }

    .modal-content {
      background: hsl(0 0% 100%);
      border: 1px solid hsl(214.3 31.8% 91.4%);
      border-radius: 0.5rem;
      box-shadow: 0 10px 15px -3px hsl(0 0% 0% / 0.1), 0 4px 6px -2px hsl(0 0% 0% / 0.05);
      max-width: 42rem;
      width: 90vw;
      max-height: 85vh;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.5rem;
      border-bottom: 1px solid hsl(214.3 31.8% 91.4%);
      background: hsl(0 0% 100%);
    }

    .modal-header h2 {
      margin: 0;
      font-size: 1.125rem;
      font-weight: 600;
      color: hsl(222.2 84% 4.9%);
      line-height: 1.25;
    }

    .modal-close {
      background: none;
      border: none;
      width: 2rem;
      height: 2rem;
      border-radius: 0.25rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      color: hsl(215.4 16.3% 46.9%);
      font-size: 1.25rem;
      font-weight: 400;
      transition: all 0.2s ease;
    }

    .modal-close:hover {
      background: hsl(210 40% 96%);
      color: hsl(222.2 84% 4.9%);
    }

    .modal-body {
      padding: 1.5rem;
      overflow-y: auto;
      flex: 1;
      background: hsl(0 0% 100%);
    }

    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      padding: 1.5rem;
      border-top: 1px solid hsl(214.3 31.8% 91.4%);
      background: hsl(210 40% 98%);
    }

    .btn-cancel {
      background: hsl(0 0% 100%);
      color: hsl(222.2 84% 4.9%);
      border: 1px solid hsl(214.3 31.8% 91.4%);
      padding: 0.5rem 1rem;
      border-radius: 0.375rem;
      cursor: pointer;
      font-size: 0.875rem;
      font-weight: 500;
      height: 2.25rem;
      transition: all 0.2s ease;
      font-family: inherit;
    }

    .btn-cancel:hover {
      background: hsl(210 40% 96%);
    }

    .btn-save {
      background: hsl(222.2 84% 4.9%);
      color: hsl(210 40% 98%);
      border: 1px solid hsl(222.2 84% 4.9%);
      padding: 0.5rem 1rem;
      border-radius: 0.375rem;
      cursor: pointer;
      font-size: 0.875rem;
      font-weight: 500;
      height: 2.25rem;
      transition: all 0.2s ease;
      font-family: inherit;
    }

    .btn-save:hover {
      background: hsl(222.2 84% 4.9% / 0.9);
    }

    .editable-text {
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .editable-text textarea {
      width: 100%;
      min-height: 20rem;
      padding: 0.75rem;
      border: 1px solid hsl(214.3 31.8% 91.4%);
      border-radius: 0.375rem;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 0.875rem;
      line-height: 1.5;
      resize: vertical;
      background-color: white !important;
      background: white !important;
      color: black !important;
      transition: border-color 0.2s ease;
      box-sizing: border-box;
      outline: none;
    }

    .editable-text textarea:focus {
      border-color: hsl(221.2 83.2% 53.3%);
      box-shadow: 0 0 0 2px hsl(221.2 83.2% 53.3% / 0.2);
      background-color: white !important;
      background: white !important;
      color: black !important;
    }

    .editable-text textarea::placeholder {
      color: hsl(215.4 16.3% 46.9%);
    }

    .editable-table {
      display: block;
      margin-bottom: 1.5rem;
    }

    .table-editor {
      border: 1px solid hsl(214.3 31.8% 91.4%);
      border-radius: 0.375rem;
      overflow: auto;
      background: hsl(0 0% 100%);
      max-height: 400px;
      box-shadow: 0 1px 2px 0 hsl(0 0% 0% / 0.05);
    }

    .table-row {
      display: flex;
      background: hsl(0 0% 100%);
    }

    .table-row:nth-child(even) {
      background: hsl(210 40% 98%);
    }

    .table-cell-input {
      flex: 1;
      min-width: 120px;
      padding: 0.75rem;
      border: none;
      margin: 0;
      font-family: inherit;
      font-size: 0.875rem;
      background: transparent;
      color: hsl(222.2 84% 4.9%);
      transition: all 0.15s ease;
      box-sizing: border-box;
      outline: none;
    }

    .table-cell-input:not(:last-child) {
      border-right: 1px solid hsl(214.3 31.8% 91.4%);
    }

    .table-row:not(:last-child) .table-cell-input {
      border-bottom: 1px solid hsl(214.3 31.8% 91.4%);
    }

    .table-cell-input:focus {
      background: hsl(221.2 83.2% 53.3% / 0.05);
      box-shadow: inset 0 0 0 2px hsl(221.2 83.2% 53.3% / 0.2);
    }
  `;
  __decorateClass$7([
    n$1({ type: Boolean })
  ], exports2.ItemModal.prototype, "isOpen", 2);
  __decorateClass$7([
    n$1({ type: Object })
  ], exports2.ItemModal.prototype, "item", 2);
  __decorateClass$7([
    n$1()
  ], exports2.ItemModal.prototype, "onSave", 2);
  __decorateClass$7([
    n$1()
  ], exports2.ItemModal.prototype, "onClose", 2);
  exports2.ItemModal = __decorateClass$7([
    t$2("docling-modal")
  ], exports2.ItemModal);
  function normalBbox(bbox, page) {
    const { height = 1 } = page.size;
    return bbox.coord_origin === "TOPLEFT" ? bbox : { ...bbox, t: height - bbox.t, b: height - bbox.b };
  }
  var __defProp$5 = Object.defineProperty;
  var __getOwnPropDesc$6 = Object.getOwnPropertyDescriptor;
  var __getProtoOf = Object.getPrototypeOf;
  var __reflectGet = Reflect.get;
  var __decorateClass$6 = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$6(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = (kind ? decorator(target, key, result) : decorator(result)) || result;
    if (kind && result) __defProp$5(target, key, result);
    return result;
  };
  var __superGet = (cls, obj, key) => __reflectGet(__getProtoOf(cls), key, obj);
  exports2.ImgPage = class ImgPage extends i$1 {
    constructor() {
      super(...arguments);
      this.pagenumbers = false;
      this.contenttags = false;
    }
    // Analyze content types on this page
    getContentTypes() {
      if (!this.items || !this.page) return [];
      const contentTypes = /* @__PURE__ */ new Set();
      const pageNo = this.page.page_no;
      this.items.forEach((item) => {
        var _a2;
        const hasProvOnPage = (_a2 = item.prov) == null ? void 0 : _a2.some((p2) => p2.page_no === pageNo);
        if (hasProvOnPage) {
          if (isDoclingDocItem.TextItem(item)) {
            contentTypes.add("text");
          } else if (isDoclingDocItem.TableItem(item)) {
            contentTypes.add("table");
          } else if (isDoclingDocItem.PictureItem(item)) {
            contentTypes.add("picture");
          }
        }
      });
      return Array.from(contentTypes);
    }
    render() {
      var _a2, _b;
      if ((_a2 = this.page) == null ? void 0 : _a2.image) {
        const { image, size, page_no } = this.page;
        const { width = 1, height = 1 } = size;
        const handleClick = this.onClickItem && this.page ? (e2, item) => {
          var _a3;
          return (_a3 = this.onClickItem) == null ? void 0 : _a3.call(this, e2, this.page, item);
        } : void 0;
        return x`
        <div class="page" @onclick=${(e2) => handleClick == null ? void 0 : handleClick(e2)}>
          <!-- page-ref tag removed as requested -->
          <svg
            class="base"
            width=${image.size.width}
            viewBox="0 0 ${width} ${height}"
          >
            ${this.backdrop ? b`
                <image
                  class="backdrop"
                  href=${image.uri}
                  width=${width}
                  height=${height}
                />

                <clippath id="clip-page-${page_no}">
                  ${(_b = this.items) == null ? void 0 : _b.map((item) => {
          var _a3;
          const prov = (_a3 = item.prov) == null ? void 0 : _a3.find((p2) => p2.page_no === page_no);
          if (prov) {
            const { l: l2, r: r2, t: t2, b: b$12 } = normalBbox(prov.bbox, this.page);
            return b`<rect
                        x=${l2}
                        y=${t2}
                        width=${r2 - l2}
                        height=${b$12 - t2}
                      />`;
          }
        })}
                </clippath>
              ` : E}

            <image
              id="image"
              href=${image.uri}
              clip-path="url(#clip-page-${page_no})"
              width=${width}
              height=${height}
            />

            ${(() => {
          const tagHeight = 14;
          const tagPadX = 2;
          const tagGap = 2;
          const tagInfos = [];
          (this.items ?? []).filter((item) => isDoclingDocItem.TableItem(item)).forEach((item) => {
            (item.prov ?? []).filter((p2) => p2.page_no === page_no).forEach((prov) => {
              const { l: l2, r: r2, t: t2, b: b2 } = normalBbox(prov.bbox, this.page);
              const type = "table";
              const extra = this.itemPart ? " " + this.itemPart(this.page, item) : "";
              let label = "";
              const isEditMode = window.location.pathname.includes("/edit");
              const tableName = item.table_name;
              if (!isEditMode && tableName) {
                label = tableName;
              } else {
                label = item.self_ref ? `#${item.self_ref.replace(/^#\//, "")}` : `#${type}`;
              }
              tagInfos.push({ r: r2, t: t2, label, type, item, prov, l: l2, b: b2, extra });
            });
          });
          tagInfos.sort((a2, b2) => a2.t - b2.t || a2.r - b2.r);
          const placed = [];
          const threshold = tagHeight + tagGap;
          tagInfos.forEach((info) => {
            let offset = 0;
            for (const p2 of placed) {
              if (Math.abs(info.r - p2.r) < 20 && Math.abs(info.t - (p2.t + p2.offset)) < threshold) {
                offset = Math.max(offset, p2.offset + threshold);
              }
            }
            placed.push({ r: info.r, t: info.t, offset });
            info.offset = offset;
          });
          return tagInfos.map((info) => {
            var _a3;
            const { l: l2, r: r2, t: t2, b: b$12, label, type, item, prov, extra, offset } = info;
            const tagWidth = label.length * 6 + tagPadX * 2;
            let tagX = l2 + (r2 - l2) / 2 - tagWidth / 2;
            let tagY = t2 - tagHeight - 4;
            if (tagX < 0) tagX = 2;
            if (tagY < 0) tagY = 2;
            return b`
                  ${this.layOver(item, prov)}
                  <rect
                    part=${`item${type ? " " + type : ""}${extra}`}
                    style=${(_a3 = this.itemStyle) == null ? void 0 : _a3.call(this, this.page, item)}
                    x=${l2}
                    y=${t2}
                    width=${r2 - l2}
                    height=${b$12 - t2}
                    vector-effect="non-scaling-stroke"
                    @click=${(e2) => {
              var _a4;
              e2.stopPropagation();
              const isClickableItem = isDoclingDocItem.TextItem(item) || isDoclingDocItem.TableItem(item);
              if (isClickableItem && ((_a4 = this.modal) == null ? void 0 : _a4.canDrawItem(item))) {
                this.attachModal(item, prov);
              } else if (handleClick) {
                handleClick(e2, item);
              }
            }}
                    @mouseenter=${(e2) => {
              const bounds = e2.currentTarget.getBoundingClientRect();
              const areas = [
                bounds.top * window.innerWidth,
                (window.innerWidth - bounds.right) * window.innerHeight,
                (window.innerHeight - bounds.bottom) * window.innerWidth,
                bounds.left * window.innerHeight
              ];
              const maxArea = Math.max(...areas);
              const quadrant = areas.findIndex((a2) => a2 === maxArea);
              this.attachTooltip(item, prov, bounds, quadrant);
            }}
                    @mouseleave=${() => this.removeTooltip()}
                  />
                  <g part="item-label ${type}">
                    <rect
                      class="tag-background"
                      x=${tagX}
                      y=${tagY}
                      rx="4" ry="4"
                      width="${tagWidth}"
                      height="${tagHeight}"
                      fill="#295887"
                      fill-opacity="1"
                      stroke="none"
                      style="fill: #295887 !important; fill-opacity: 1 !important; stroke: none !important; stroke-width: 0 !important; cursor: default !important; filter:drop-shadow(0 2px 4px rgba(0,0,0,0.15));"
                    />
                    <text
                      x=${tagX + tagPadX}
                      y=${tagY + tagHeight / 2 + 3}
                      font-size="9"
                      fill="white"
                      font-weight="500"
                      font-family="monospace, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace"
                      style="pointer-events:none;user-select:none;"
                    >${label}</text>
                  </g>
                `;
          });
        })()}
          </svg>

          ${this.renderTrace()}
          ${this.pagenumbers ? x`<header
                  part="page-number-top"
                  class="page-number-top"
                  title="Page ${page_no}"
                >
                  ${page_no}
                </header>

                <header
                  part="page-number-bottom"
                  class="page-number-bottom"
                  title="Page ${page_no}"
                >
                  ${page_no}
                </header>` : E}
            
          ${this.contenttags ? x`<div
                part="content-tags-sidebar"
                class="content-tags-sidebar"
                title="Content Types"
              >
                ${this.getContentTypes().map((type) => {
          const styles = {
            text: { variant: "default", label: "Text" },
            table: { variant: "secondary", label: "Table" },
            picture: { variant: "outline", label: "Image" }
          };
          const style = styles[type] || { variant: "default", label: type };
          return x`<span
                    class="content-tag content-tag-${type} content-tag-${style.variant}"
                    part="content-tag content-tag-${type}"
                  >
                    ${style.label}
                  </span>`;
        })}
              </div>` : E}
        </div>
      `;
      } else {
        return x`Invalid page image.`;
      }
    }
    layOver(item, prov) {
      var _a2;
      if ((_a2 = this.overlay) == null ? void 0 : _a2.canDrawItem(item)) {
        const clone = this.overlay.cloneNode(true);
        clone.item = item;
        clone.page = this.page;
        clone.prov = prov;
        const { l: l2, r: r2, t: t2, b: b$12 } = normalBbox(prov.bbox, this.page);
        const overlayClass = isDoclingDocItem.PictureItem(item) ? "softOverlay" : "hardOverlay";
        return b`<foreignObject part="overlay" class=${overlayClass} x=${l2} y=${t2} width=${r2 - l2} height=${b$12 - t2}>${clone}</foreignObject>`;
      }
    }
    attachTooltip(item, prov, bounds, quadrant) {
      var _a2;
      if ((_a2 = this.tooltip) == null ? void 0 : _a2.canDrawItem(item)) {
        const clone = this.tooltip.cloneNode(true);
        clone.id = "tooltip";
        clone.setAttribute("part", "tooltip");
        clone.className = "tooltip";
        clone.setAttribute(
          "style",
          `
        ${quadrant === 1 ? `left: ${bounds.right}px` : quadrant === 3 ? `right: ${window.outerWidth - bounds.left}px` : `left: calc(${bounds.left}px - 2rem)`};
        ${quadrant === 0 ? `bottom: ${window.innerHeight - bounds.top}px` : quadrant === 2 ? `top: ${bounds.bottom}px` : `top: calc(${bounds.top}px - 2rem)`};
        max-width: ${2 * Math.max(prov.bbox.r - prov.bbox.l, 200)}px;
        `
        );
        clone.item = item;
        clone.page = this.page;
        this.renderRoot.appendChild(clone);
      }
    }
    removeTooltip() {
      var _a2;
      (_a2 = this.renderRoot.querySelector("#tooltip")) == null ? void 0 : _a2.remove();
    }
    attachModal(item, prov) {
      var _a2;
      if ((_a2 = this.modal) == null ? void 0 : _a2.canDrawItem(item)) {
        this.removeModal();
        const clone = this.modal.cloneNode(true);
        clone.id = "modal";
        clone.setAttribute("part", "modal");
        clone.isOpen = true;
        clone.item = item;
        clone.page = this.page;
        clone.prov = prov;
        clone.onSave = (item2, modifiedContent) => {
          console.log("Modal save callback - Item:", item2.self_ref);
          console.log("Modified content:", modifiedContent);
          this.dispatchEvent(new CustomEvent("item-modified", {
            detail: { item: item2, modifiedContent },
            bubbles: true
          }));
        };
        clone.onClose = () => {
          this.removeModal();
        };
        document.body.appendChild(clone);
      }
    }
    removeModal() {
      const existingModal = document.getElementById("modal");
      if (existingModal) {
        existingModal.remove();
      }
    }
    renderTrace() {
      if (this.trace) {
        const clone = this.trace.cloneNode(true);
        clone.page = this.page;
        clone.items = this.items;
        return clone;
      }
    }
  };
  exports2.ImgPage.styles = [
    __superGet(exports2.ImgPage, exports2.ImgPage, "styles") ?? [],
    i$4`
      .page {
        position: relative;
        width: fit-content;
        color: black;
      }
      .page-ref {
        position: absolute;
        top: 4px;
        left: 4px;
        z-index: 10;
        display: inline-block;
        padding: 1px 6px;
        background-color: #f5f5ff;
        border-radius: 4px;
        font-size: 0.7em;
        font-family: monospace;
        color: #4a4aff;
        border: 1px solid #e0e0ff;
        white-space: nowrap;
        margin: 2px 0;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
      }
      .base {
        max-width: 100%;
      }
      svg:not(.base) {
        position: absolute;
        inset: 0;
      }
      .backdrop {
        opacity: 0.3;
      }
      .page-number-top,
      .page-number-bottom {
        position: absolute;
        left: 0;
        width: fit-content;
        padding: 0 0.25rem;
        font-size: 0.75rem;
        line-height: 1rem;
        color: rgb(120, 120, 120);
        mix-blend-mode: difference;
      }
      .page-number-top {
        top: 0;
      }
      .page-number-bottom {
        bottom: 0;
      }
      .content-tags-sidebar {
        position: absolute;
        left: 0;
        bottom: 0;
        display: flex;
        justify-content: flex-start;
        gap: 0.25rem;
        padding: 0.5rem;
        pointer-events: none;
      }
      /* Shadcn-style content tag variants */
      .content-tag {
        display: inline-flex;
        align-items: center;
        font-size: 0.75rem;
        font-weight: 500;
        padding: 0.125rem 0.5rem;
        border-radius: 0.375rem;
        font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
        line-height: 1.25rem;
        transition: all 0.2s ease-in-out;
        white-space: nowrap;
      }
      /* Default variant - subtle gray */
      .content-tag-default {
        background-color: hsl(210 40% 4%);
        color: hsl(210 40% 98%);
        border: 1px solid hsl(214.3 31.8% 91.4%);
      }
      /* Secondary variant - muted */
      .content-tag-secondary {
        background-color: hsl(210 40% 96%);
        color: hsl(222.2 84% 4.9%);
        border: 1px solid hsl(214.3 31.8% 91.4%);
      }
      /* Outline variant - border only */
      .content-tag-outline {
        background-color: transparent;
        color: hsl(222.2 84% 4.9%);
        border: 1px solid hsl(214.3 31.8% 91.4%);
        backdrop-filter: blur(8px);
        background-color: hsla(0, 0%, 100%, 0.8);
      }
      rect {
        fill: blue;
        fill-opacity: 0.0001;
        stroke: grey;
        stroke-width: 1px;
        stroke-dasharray: 1;
        cursor: pointer;
      }
      rect.tag-background {
        fill: #295887 !important;
        fill-opacity: 1 !important;
        stroke: none !important;
        stroke-width: 0 !important;
        stroke-dasharray: none !important;
        cursor: default !important;
      }
      rect:hover {
        fill-opacity: 0.1;
        stroke: blue;
      }
      rect.tag-background:hover {
        fill: #295887 !important;
        fill-opacity: 1 !important;
        stroke: none !important;
      }
      rect:target {
        stroke: blue;
        stroke-width: 3px;
        stroke-dasharray: none;
      }
      .hardOverlay,
      .softOverlay {
        font-size: 62.5%;
        background-color: white;
      }
      .softOverlay {
        opacity: 0.9;
      }
      .tooltip {
        position: fixed;
        z-index: 100;
        padding: 1rem;
        margin: 1rem;
        background: white;
        border: 1px solid rgb(230, 230, 230);
        box-shadow: 0 0.5rem 1rem 0 rgba(0, 0, 0, 0.2);
      }
    `
  ];
  __decorateClass$6([
    n$1({ type: Object })
  ], exports2.ImgPage.prototype, "page", 2);
  __decorateClass$6([
    n$1({ type: Array })
  ], exports2.ImgPage.prototype, "items", 2);
  __decorateClass$6([
    n$1({ type: Boolean })
  ], exports2.ImgPage.prototype, "pagenumbers", 2);
  __decorateClass$6([
    n$1({ type: Boolean })
  ], exports2.ImgPage.prototype, "contenttags", 2);
  __decorateClass$6([
    n$1()
  ], exports2.ImgPage.prototype, "itemPart", 2);
  __decorateClass$6([
    n$1()
  ], exports2.ImgPage.prototype, "itemStyle", 2);
  __decorateClass$6([
    n$1()
  ], exports2.ImgPage.prototype, "onClickItem", 2);
  __decorateClass$6([
    n$1({ type: Boolean })
  ], exports2.ImgPage.prototype, "backdrop", 2);
  __decorateClass$6([
    n$1({ type: Object })
  ], exports2.ImgPage.prototype, "overlay", 2);
  __decorateClass$6([
    n$1({ type: Object })
  ], exports2.ImgPage.prototype, "tooltip", 2);
  __decorateClass$6([
    n$1({ type: Object })
  ], exports2.ImgPage.prototype, "modal", 2);
  __decorateClass$6([
    n$1({ type: Object })
  ], exports2.ImgPage.prototype, "trace", 2);
  exports2.ImgPage = __decorateClass$6([
    t$2("docling-img-page")
  ], exports2.ImgPage);
  /**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   */
  const i = Symbol();
  class h {
    get taskComplete() {
      return this.t || (1 === this.i ? this.t = new Promise(((t2, s2) => {
        this.o = t2, this.h = s2;
      })) : 3 === this.i ? this.t = Promise.reject(this.l) : this.t = Promise.resolve(this.u)), this.t;
    }
    constructor(t2, s2, i2) {
      var _a2;
      this.p = 0, this.i = 0, (this._ = t2).addController(this);
      const h2 = "object" == typeof s2 ? s2 : { task: s2, args: i2 };
      this.v = h2.task, this.j = h2.args, this.m = h2.argsEqual ?? r, this.k = h2.onComplete, this.A = h2.onError, this.autoRun = h2.autoRun ?? true, "initialValue" in h2 && (this.u = h2.initialValue, this.i = 2, this.O = (_a2 = this.T) == null ? void 0 : _a2.call(this));
    }
    hostUpdate() {
      true === this.autoRun && this.S();
    }
    hostUpdated() {
      "afterUpdate" === this.autoRun && this.S();
    }
    T() {
      if (void 0 === this.j) return;
      const t2 = this.j();
      if (!Array.isArray(t2)) throw Error("The args function must return an array");
      return t2;
    }
    async S() {
      const t2 = this.T(), s2 = this.O;
      this.O = t2, t2 === s2 || void 0 === t2 || void 0 !== s2 && this.m(s2, t2) || await this.run(t2);
    }
    async run(t2) {
      var _a2, _b, _c, _d, _e;
      let s2, h2;
      t2 ?? (t2 = this.T()), this.O = t2, 1 === this.i ? (_a2 = this.q) == null ? void 0 : _a2.abort() : (this.t = void 0, this.o = void 0, this.h = void 0), this.i = 1, "afterUpdate" === this.autoRun ? queueMicrotask((() => this._.requestUpdate())) : this._.requestUpdate();
      const r2 = ++this.p;
      this.q = new AbortController();
      let e2 = false;
      try {
        s2 = await this.v(t2, { signal: this.q.signal });
      } catch (t3) {
        e2 = true, h2 = t3;
      }
      if (this.p === r2) {
        if (s2 === i) this.i = 0;
        else {
          if (false === e2) {
            try {
              (_b = this.k) == null ? void 0 : _b.call(this, s2);
            } catch {
            }
            this.i = 2, (_c = this.o) == null ? void 0 : _c.call(this, s2);
          } else {
            try {
              (_d = this.A) == null ? void 0 : _d.call(this, h2);
            } catch {
            }
            this.i = 3, (_e = this.h) == null ? void 0 : _e.call(this, h2);
          }
          this.u = s2, this.l = h2;
        }
        this._.requestUpdate();
      }
    }
    abort(t2) {
      var _a2;
      1 === this.i && ((_a2 = this.q) == null ? void 0 : _a2.abort(t2));
    }
    get value() {
      return this.u;
    }
    get error() {
      return this.l;
    }
    get status() {
      return this.i;
    }
    render(t2) {
      var _a2, _b, _c, _d;
      switch (this.i) {
        case 0:
          return (_a2 = t2.initial) == null ? void 0 : _a2.call(t2);
        case 1:
          return (_b = t2.pending) == null ? void 0 : _b.call(t2);
        case 2:
          return (_c = t2.complete) == null ? void 0 : _c.call(t2, this.value);
        case 3:
          return (_d = t2.error) == null ? void 0 : _d.call(t2, this.error);
        default:
          throw Error("Unexpected status: " + this.i);
      }
    }
  }
  const r = (s2, i2) => s2 === i2 || s2.length === i2.length && s2.every(((s3, h2) => !f$1(s3, i2[h2])));
  function pagesOf(doc) {
    return Object.values((doc == null ? void 0 : doc.pages) ?? {}).sort(
      (p1, p2) => p1.page_no - p2.page_no
    );
  }
  async function loadItems(src, filters = {}) {
    var _a2, _b, _c;
    let doc;
    if (typeof src === "string") {
      const fetched = await fetch(src);
      doc = await fetched.json();
    } else if (typeof src === "object" && isDocling.Document(src)) {
      doc = src;
    }
    const pages = pagesOf(doc);
    const allItems = Array.from(
      iterateDocumentItems(doc, { traversePictures: true })
    ).map(([item]) => item);
    let retainedItems = allItems;
    const cutPages = /* @__PURE__ */ new Set();
    if (typeof filters.items === "string") {
      const cropPaths = new Set(
        filters.items.split(",").map((s2) => s2.trim()).filter((s2) => s2.length > 0)
      );
      if (cropPaths.size > 0) {
        retainedItems = [];
        for (const item of allItems) {
          const refParts = item.self_ref.split("/");
          const partialPaths = [];
          for (let i2 = 2; i2 < refParts.length + 1; i2++) {
            partialPaths.push(refParts.slice(0, i2).join("/"));
          }
          (_a2 = item.prov) == null ? void 0 : _a2.forEach((p2) => partialPaths.push(`#/pages/${p2.page_no}`));
          if (partialPaths.some((p2) => cropPaths.has(p2))) {
            retainedItems.push(item);
          } else {
            (_b = item.prov) == null ? void 0 : _b.forEach((p2) => cutPages.add(p2.page_no));
          }
        }
      }
    } else if (Array.isArray(filters.items)) {
      retainedItems = [];
      const allowedItems = new Set(filters.items);
      for (const item of allItems) {
        if (allowedItems.has(item)) {
          retainedItems.push(item);
        } else {
          (_c = item.prov) == null ? void 0 : _c.forEach((p2) => cutPages.add(p2.page_no));
        }
      }
    }
    const pageToItems = {};
    for (const p2 of pages) {
      pageToItems[p2.page_no] = [];
    }
    for (const item of retainedItems) {
      let added = false;
      for (const p2 of item.prov ?? []) {
        if (pageToItems[p2.page_no].at(-1) !== item) {
          pageToItems[p2.page_no].push(item);
          added = true;
        }
      }
      if (!added && doc && doc.body && Array.isArray(doc.body.children)) {
        const ref = item.self_ref;
        const childIdx = doc.body.children.findIndex(
          (c2) => (c2.$ref || c2["$ref"]) === ref
        );
        if (childIdx !== -1 && pages.length > 0) {
          const page = pages[childIdx % pages.length];
          if (page && pageToItems[page.page_no].at(-1) !== item) {
            pageToItems[page.page_no].push(item);
          }
        }
      }
    }
    return pages.map((page) => ({
      page,
      items: pageToItems[page.page_no],
      trimmed: cutPages.has(page.page_no)
    }));
  }
  var __defProp$4 = Object.defineProperty;
  var __getOwnPropDesc$5 = Object.getOwnPropertyDescriptor;
  var __decorateClass$5 = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$5(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = (kind ? decorator(target, key, result) : decorator(result)) || result;
    if (kind && result) __defProp$4(target, key, result);
    return result;
  };
  exports2.ImgTrace = class ImgTrace extends i$1 {
    render() {
      if (this.page && this.items && this.items.length > 0) {
        const { page_no, size } = this.page;
        const { width = 1, height = 1 } = size;
        const centers = this.items.map((item) => {
          var _a2, _b;
          const box = normalBbox((_b = (_a2 = item.prov) == null ? void 0 : _a2.find((p2) => p2.page_no === page_no)) == null ? void 0 : _b.bbox, this.page);
          return [
            (box.l + box.r) / 2,
            (box.t + box.b) / 2
          ];
        });
        const d2 = `M${centers[0][0]} 0 ${centers.slice(0).map((c2) => `L${c2[0]} ${c2[1]}`)} L${centers.at(-1)[0]} ${height}`;
        return x`<svg viewBox="0 0 ${width} ${height}">
        <marker
          id="arrow"
          viewBox="0 0 10 10"
          refX="0"
          refY="5"
          markerWidth="4"
          markerHeight="4"
          orient="auto"
        >
          <path d="M 0 0 L 10 5 L 0 10" />
        </marker>

        <path
          class="halo"
          vector-effect="non-scaling-stroke"
          d=${d2}
          marker-start="url(#arrow)"
        />

        <path
          class="trace"
          vector-effect="non-scaling-stroke"
          d=${d2}
          marker-start="url(#arrow)"
        />
      </svg>`;
      }
    }
  };
  exports2.ImgTrace.styles = i$4`
    svg {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }

    .halo {
      fill: none;
      stroke-width: 5px;
      stroke: white;
      stroke-linejoin: round;
    }

    .trace {
      fill: none;
      stroke-width: 3px;
      stroke: rgba(0, 0, 255);
      stroke-linejoin: round;
    }

    marker > path {
      fill: rgba(0, 0, 255);
      stroke: none;
    }
  `;
  __decorateClass$5([
    n$1({ type: Object })
  ], exports2.ImgTrace.prototype, "page", 2);
  __decorateClass$5([
    n$1({ type: Array })
  ], exports2.ImgTrace.prototype, "items", 2);
  exports2.ImgTrace = __decorateClass$5([
    t$2("docling-trace")
  ], exports2.ImgTrace);
  var __defProp$3 = Object.defineProperty;
  var __getOwnPropDesc$4 = Object.getOwnPropertyDescriptor;
  var __decorateClass$4 = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$4(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = (kind ? decorator(target, key, result) : decorator(result)) || result;
    if (kind && result) __defProp$3(target, key, result);
    return result;
  };
  exports2.ImgPages = class ImgPages extends i$1 {
    constructor() {
      super(...arguments);
      this.src = "";
      this.trim = "pages";
      this.fetchTask = new h(this, {
        task: async ([src, items]) => loadItems(src, { items }),
        args: () => [this.src, this.items]
      });
    }
    render() {
      const children = Array.from(this.childNodes);
      return this.fetchTask.render({
        pending: () => x`<p>...</p>`,
        complete: (paged) => x`
        ${paged.filter((p2) => !this.trim || p2.items.length > 0).map(
          ({ page, items }) => x`<docling-img-page
                part="page"
                .page=${page}
                .items=${items}
                .pagenumbers=${this.pagenumbers !== void 0}
                .contenttags=${this.contenttags !== void 0}
                .itemPart=${this.itemPart}
                .itemStyle=${this.itemStyle}
                .onClickItem=${this.onClickItem}
                .backdrop=${this.backdrop !== void 0}
                .overlay=${children.find((c2) => c2 instanceof exports2.ItemOverlay)}
                .tooltip=${children.find((c2) => c2 instanceof exports2.ItemTooltip)}
                .modal=${children.find((c2) => c2 instanceof exports2.ItemModal)}
                .trace=${children.find((c2) => c2 instanceof exports2.ImgTrace)}
              />`
        )}
      `
      });
    }
  };
  exports2.ImgPages.styles = i$4`
    :host {
      width: fit-content;

      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;

      color: black;
    }
  `;
  __decorateClass$4([
    n$1()
  ], exports2.ImgPages.prototype, "alt", 2);
  __decorateClass$4([
    n$1()
  ], exports2.ImgPages.prototype, "backdrop", 2);
  __decorateClass$4([
    n$1()
  ], exports2.ImgPages.prototype, "items", 2);
  __decorateClass$4([
    n$1({ type: Boolean })
  ], exports2.ImgPages.prototype, "pagenumbers", 2);
  __decorateClass$4([
    n$1({ type: Boolean })
  ], exports2.ImgPages.prototype, "contenttags", 2);
  __decorateClass$4([
    n$1()
  ], exports2.ImgPages.prototype, "src", 2);
  __decorateClass$4([
    n$1()
  ], exports2.ImgPages.prototype, "trim", 2);
  __decorateClass$4([
    n$1()
  ], exports2.ImgPages.prototype, "itemPart", 2);
  __decorateClass$4([
    n$1()
  ], exports2.ImgPages.prototype, "itemStyle", 2);
  __decorateClass$4([
    n$1()
  ], exports2.ImgPages.prototype, "onClickItem", 2);
  exports2.ImgPages = __decorateClass$4([
    t$2("docling-img")
  ], exports2.ImgPages);
  /**
   * @license
   * Copyright 2018 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   */
  const o = (o2) => o2 ?? E;
  var __defProp$2 = Object.defineProperty;
  var __getOwnPropDesc$3 = Object.getOwnPropertyDescriptor;
  var __decorateClass$3 = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$3(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = (kind ? decorator(target, key, result) : decorator(result)) || result;
    if (kind && result) __defProp$2(target, key, result);
    return result;
  };
  exports2.TablePage = class TablePage extends i$1 {
    constructor() {
      super(...arguments);
      this.columns = [];
    }
    render() {
      var _a2, _b, _c, _d, _e, _f, _g;
      return x`
      ${this.pagenumbers ? x`
            <tr>
              <td
                part="page-number-top"
                class="page-number"
                title="Page ${(_a2 = this.page) == null ? void 0 : _a2.page_no}"
                colspan=${((_b = this.columns) == null ? void 0 : _b.length) ?? 1}
              >
                ${(_c = this.page) == null ? void 0 : _c.page_no}
              </td>
            </tr>
          ` : E}
      ${(_d = this.items) == null ? void 0 : _d.map(
        (item) => {
          var _a3;
          return x`<tr
            part=${"item" + (this.itemPart ? " " + this.itemPart(this.page, item) : "")}
            style=${o((_a3 = this.itemStyle) == null ? void 0 : _a3.call(this, this.page, item))}
          >
            ${this.columns.map((col) => {
            const copy = col.cloneNode(true);
            copy.item = item;
            copy.page = this.page;
            return x`
                <td
                  @onclick=${(e2) => {
              var _a4;
              return (_a4 = this.onClickItem) == null ? void 0 : _a4.call(this, e2, this.page, item);
            }}
                >
                  ${copy}
                </td>
              `;
          })}
          </tr>`;
        }
      )}
      ${this.pagenumbers ? x`<tr>
            <td
              part="page-number-bottom"
              class="page-number"
              title="Page ${(_e = this.page) == null ? void 0 : _e.page_no}"
              colspan=${((_f = this.columns) == null ? void 0 : _f.length) ?? 1}
            >
              ${(_g = this.page) == null ? void 0 : _g.page_no}
            </td>
          </tr>` : E}
    `;
    }
  };
  exports2.TablePage.styles = i$4`
    :host {
      display: table-row-group;
    }

    tbody {
      border-bottom: 1px solid rgb(220, 220, 220);
    }

    .page-number {
      padding: 0.25rem;

      background-color: white;
      color: rgb(120, 120, 120);
      font-size: 0.75rem;
      line-height: 1rem;
    }

    tr {
      cursor: pointer;
    }

    tr:not(:nth-last-child(2)) {
      border-bottom: 1px dotted rgb(220, 220, 220);
    }

    td {
      padding: 1rem;
      background-color: white;
      vertical-align: top;
    }

    tr:hover td {
      filter: brightness(95%);
    }
  `;
  __decorateClass$3([
    n$1({ type: Object })
  ], exports2.TablePage.prototype, "page", 2);
  __decorateClass$3([
    n$1({ type: Array })
  ], exports2.TablePage.prototype, "items", 2);
  __decorateClass$3([
    n$1({ type: Array })
  ], exports2.TablePage.prototype, "columns", 2);
  __decorateClass$3([
    n$1({ type: Boolean })
  ], exports2.TablePage.prototype, "pagenumbers", 2);
  __decorateClass$3([
    n$1()
  ], exports2.TablePage.prototype, "itemPart", 2);
  __decorateClass$3([
    n$1()
  ], exports2.TablePage.prototype, "itemStyle", 2);
  __decorateClass$3([
    n$1()
  ], exports2.TablePage.prototype, "onClickItem", 2);
  exports2.TablePage = __decorateClass$3([
    t$2("docling-table-page")
  ], exports2.TablePage);
  var __getOwnPropDesc$2 = Object.getOwnPropertyDescriptor;
  var __decorateClass$2 = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$2(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = decorator(result) || result;
    return result;
  };
  let TableColumn = class extends exports2.ItemView {
    constructor() {
      super(...arguments);
      this.type = "column";
    }
  };
  TableColumn = __decorateClass$2([
    t$2("docling-column")
  ], TableColumn);
  var __defProp$1 = Object.defineProperty;
  var __getOwnPropDesc$1 = Object.getOwnPropertyDescriptor;
  var __decorateClass$1 = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc$1(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = (kind ? decorator(target, key, result) : decorator(result)) || result;
    if (kind && result) __defProp$1(target, key, result);
    return result;
  };
  exports2.TablePages = class TablePages extends i$1 {
    constructor() {
      super(...arguments);
      this.src = "";
      this.fetchTask = new h(this, {
        task: async ([src, items]) => loadItems(src, { items }),
        args: () => [this.src, this.items]
      });
    }
    render() {
      const itemChildren = Array.from(this.childNodes).filter(
        (item) => item.nodeName.toLowerCase().startsWith("docling-column")
      );
      const columns = itemChildren.length > 0 ? itemChildren : [new TableColumn(), new TableColumn()];
      if (itemChildren.length === 0) {
        columns[1].appendChild(new exports2.ItemProvenance());
      }
      return this.fetchTask.render({
        pending: () => x`<p>...</p>`,
        complete: (paged) => x`
        <table part="pages">
          ${paged.filter((p2) => p2.items.length > 0).map(
          ({ page, items }) => x`<docling-table-page
                  .page=${page}
                  .items=${items}
                  .columns=${columns}
                  .pagenumbers=${this.pagenumbers !== void 0}
                  .itemPart=${this.itemPart}
                  .itemStyle=${this.itemStyle}
                  .onClickItem=${this.onClickItem}
                />`
        )}
        </table>
      `
      });
    }
  };
  exports2.TablePages.styles = i$4`
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      background-color: white;
    }
  `;
  __decorateClass$1([
    n$1()
  ], exports2.TablePages.prototype, "alt", 2);
  __decorateClass$1([
    n$1()
  ], exports2.TablePages.prototype, "items", 2);
  __decorateClass$1([
    n$1({ type: Boolean })
  ], exports2.TablePages.prototype, "pagenumbers", 2);
  __decorateClass$1([
    n$1()
  ], exports2.TablePages.prototype, "src", 2);
  __decorateClass$1([
    n$1()
  ], exports2.TablePages.prototype, "itemPart", 2);
  __decorateClass$1([
    n$1()
  ], exports2.TablePages.prototype, "itemStyle", 2);
  __decorateClass$1([
    n$1()
  ], exports2.TablePages.prototype, "onClickItem", 2);
  exports2.TablePages = __decorateClass$1([
    t$2("docling-table")
  ], exports2.TablePages);
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __decorateClass = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc(target, key) : target;
    for (var i2 = decorators.length - 1, decorator; i2 >= 0; i2--)
      if (decorator = decorators[i2])
        result = (kind ? decorator(target, key, result) : decorator(result)) || result;
    if (kind && result) __defProp(target, key, result);
    return result;
  };
  exports2.DoclingModal = class DoclingModal extends i$1 {
    constructor() {
      super(...arguments);
      this.targetRef = "";
      this.originalItem = {};
      this.isOpen = false;
      this.saving = false;
      this.editedContent = "";
      this.isEditing = false;
      this.handleBackdropClick = (e2) => {
        if (e2.target === this) {
          this.closeModal();
        }
      };
      this.handleContentChange = (e2) => {
        const target = e2.target;
        this.editedContent = target.value;
        if (this.autosaveTimeout) clearTimeout(this.autosaveTimeout);
        this.autosaveTimeout = setTimeout(() => {
          var _a2;
          if (typeof ((_a2 = this.originalItem) == null ? void 0 : _a2.text) !== "undefined") {
            const targetRef = `${this.targetRef}/text`;
            const newData = this.editedContent;
            const updateEvent = new CustomEvent("docling-modal-autosave", {
              detail: {
                targetRef,
                newData,
                timestamp: Date.now()
              },
              bubbles: true,
              composed: true
            });
            this.dispatchEvent(updateEvent);
          }
        }, 500);
      };
      this.handleKeyDown = (e2) => {
        if (e2.key === "Escape") {
          this.closeModal();
        }
      };
    }
    connectedCallback() {
      super.connectedCallback();
      this.addEventListener("click", this.handleBackdropClick);
    }
    disconnectedCallback() {
      super.disconnectedCallback();
      this.removeEventListener("click", this.handleBackdropClick);
    }
    openModal(targetRef, originalItem) {
      console.log("=== MODAL OPENING ===");
      console.log("targetRef:", targetRef);
      console.log("originalItem:", originalItem);
      this.targetRef = targetRef;
      this.originalItem = originalItem;
      this.editedContent = (originalItem == null ? void 0 : originalItem.text) || "";
      this.isOpen = true;
      this.setAttribute("open", "");
      this.updateComplete.then(() => {
        var _a2;
        const textarea = (_a2 = this.shadowRoot) == null ? void 0 : _a2.querySelector(".content-textarea");
        if (textarea) {
          textarea.focus();
          textarea.select();
        }
      });
    }
    closeModal() {
      console.log("=== MODAL CLOSING ===");
      this.isOpen = false;
      this.removeAttribute("open");
      this.editedContent = "";
      this.targetRef = "";
      this.originalItem = {};
    }
    render() {
      var _a2;
      typeof ((_a2 = this.originalItem) == null ? void 0 : _a2.text) !== "undefined";
      return x`
      <div class="modal-content" @click=${(e2) => e2.stopPropagation()}>
        <div class="modal-header" style="display: flex; align-items: center; gap: 0.5rem;">
          <h3 class="modal-title">Edit Content</h3>
          ${this.saving ? x`<span style="display: flex; align-items: center; font-size: 0.95em; color: #888; margin-left: 8px;">
                <span class="saving-spinner"></span>
                Saving...
              </span>` : null}
          <button class="close-button" @click=${this.closeModal}>×</button>
        </div>
        <div class="content-area">
          <textarea
            class="content-textarea"
            .value=${this.editedContent}
            @input=${this.handleContentChange}
            @keydown=${this.handleKeyDown}
            placeholder="Enter your content here..."
          ></textarea>
        </div>
        <!-- Removed save and cancel buttons - auto-save only -->
      </div>
    `;
    }
  };
  exports2.DoclingModal.styles = i$4`
    :host {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      opacity: 0;
      visibility: hidden;
      transition: opacity 0.3s ease, visibility 0.3s ease;
    }

    :host([open]) {
      opacity: 1;
      visibility: visible;
    }

    .modal-content {
      background: white;
      border-radius: 8px;
      padding: 24px;
      max-width: 600px;
      width: 90%;
      max-height: 80vh;
      overflow-y: auto;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      padding-bottom: 16px;
      border-bottom: 1px solid #e5e7eb;
    }

    .modal-title {
      font-size: 18px;
      font-weight: 600;
      color: #111827;
    }

    .close-button {
      background: none;
      border: none;
      font-size: 24px;
      cursor: pointer;
      color: #6b7280;
      padding: 4px;
      border-radius: 4px;
    }

    .close-button:hover {
      background: #f3f4f6;
      color: #111827;
    }

    .content-area {
      margin-bottom: 20px;
    }

    .content-label {
      display: block;
      font-weight: 500;
      color: #374151;
      margin-bottom: 8px;
    }

    .content-textarea {
      width: 100%;
      min-height: 120px;
      padding: 12px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      font-family: inherit;
      font-size: 14px;
      line-height: 1.5;
      resize: vertical;
    }

    .content-textarea:focus {
      outline: none;
      border-color: #3b82f6;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    }

    @keyframes spin {
      100% {
        transform: rotate(360deg);
      }
    }

    .saving-spinner {
      display: inline-block;
      width: 16px;
      height: 16px;
      border: 2px solid #3b82f6;
      border-bottom-color: transparent;
      border-radius: 50%;
      margin-right: 4px;
      animation: spin 1s linear infinite;
    }
  `;
  __decorateClass([
    n$1({ type: String })
  ], exports2.DoclingModal.prototype, "targetRef", 2);
  __decorateClass([
    n$1({ type: Object })
  ], exports2.DoclingModal.prototype, "originalItem", 2);
  __decorateClass([
    n$1({ type: Boolean })
  ], exports2.DoclingModal.prototype, "isOpen", 2);
  __decorateClass([
    n$1({ type: Boolean })
  ], exports2.DoclingModal.prototype, "saving", 2);
  __decorateClass([
    r$2()
  ], exports2.DoclingModal.prototype, "editedContent", 2);
  __decorateClass([
    r$2()
  ], exports2.DoclingModal.prototype, "isEditing", 2);
  exports2.DoclingModal = __decorateClass([
    t$2("docling-modal")
  ], exports2.DoclingModal);
  exports2.DoclingAnnotationElement = DoclingAnnotationElement;
  exports2.DoclingItemElement = DoclingItemElement;
  exports2.customDoclingAnnotationElement = customDoclingAnnotationElement;
  exports2.customDoclingItemElement = customDoclingItemElement;
  exports2.normalBbox = normalBbox;
  Object.defineProperty(exports2, Symbol.toStringTag, { value: "Module" });
}));
