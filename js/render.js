/* A small page updater. index.html holds the markup inside <template id="site">.
   {{ name }}            shows a value from App.values()
   data-if="name"        shows the element only while the value is true
   data-for="x in list"  repeats the element for every item
   data-click / data-input / data-ref   call a function from App.values()
   data-reveal           rises into view when scrolled to */
const HOLE = /\{\{\s*([\w.]+)\s*\}\}/g;

/* The 40px is fixed, not a share of the screen, so the last item on a page can reach it on tall screens too. */
const reveal = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    target.classList.add('seen');
    reveal.unobserve(target);
  }
}, { rootMargin: '0px 0px -40px 0px' });

function lookUp(scope, path) {
  return path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), scope);
}

function fillIn(text, scope) {
  return text.replace(HOLE, (_, path) => {
    const value = lookUp(scope, path);
    return value == null ? '' : value;
  });
}

function bindText(source) {
  const node = document.createTextNode('');
  return {
    nodes: [node],
    update(scope) {
      const text = fillIn(source.data, scope);
      if (node.data !== text) node.data = text;
    },
    remove() { node.remove(); }
  };
}

function bindElement(source) {
  const element = source.cloneNode(false);
  const holes = [], events = [];
  let ref = '', scope = {}, called = false;
  for (const { name, value } of [...source.attributes]) {
    if (name === 'data-if' || name === 'data-for') element.removeAttribute(name);
    else if (name === 'data-reveal') reveal.observe(element);
    else if (name === 'data-ref') { ref = value; element.removeAttribute(name); }
    else if (name === 'data-click' || name === 'data-input') { events.push([name.slice(5), value]); element.removeAttribute(name); }
    else if (value.includes('{{')) {
      const whole = value.match(/^\{\{\s*([\w.]+)\s*\}\}$/);
      holes.push({ name, value, path: whole && whole[1], last: null });
      element.removeAttribute(name);
    }
  }
  for (const [type, path] of events) {
    element.addEventListener(type, (event) => {
      const run = lookUp(scope, path);
      if (run) run(event);
    });
  }
  const children = [...source.childNodes].map(bind);
  for (const child of children) element.append(...child.nodes);
  return {
    nodes: [element],
    update(next) {
      scope = next;
      for (const child of children) child.update(scope);
      for (const hole of holes) {
        const value = hole.path ? lookUp(scope, hole.path) : fillIn(hole.value, scope);
        if (hole.name === 'value') {
          if (element.value !== String(value ?? '')) element.value = value ?? '';
        } else if (value !== hole.last) {
          hole.last = value;
          if (value == null) element.removeAttribute(hole.name);
          else element.setAttribute(hole.name, value);
        }
      }
      if (ref && !called) { called = true; lookUp(scope, ref)(element); }
    },
    remove() {
      for (const child of children) child.remove();
      if (ref && called) lookUp(scope, ref)(null);
      reveal.unobserve(element);
      element.remove();
    }
  };
}

/* One copy of a data-if or data-for block. A <template> block can hold several elements. */
function bindCopy(source) {
  const parts = source.localName === 'template' ? [...source.content.childNodes].map(bind) : [bindElement(source)];
  return {
    get nodes() { return parts.flatMap((part) => part.nodes); },
    update(scope) { for (const part of parts) part.update(scope); },
    remove() { for (const part of parts) part.remove(); }
  };
}

function bindBlock(source) {
  const marker = document.createComment(''), copies = [];
  const rule = source.getAttribute('data-for'), test = source.getAttribute('data-if');
  const [item, list] = rule ? rule.split(' in ') : [];
  return {
    get nodes() { return [...copies.flatMap((copy) => copy.nodes), marker]; },
    update(scope) {
      const items = rule ? lookUp(scope, list) || [] : lookUp(scope, test) ? [null] : [];
      while (copies.length > items.length) copies.pop().remove();
      items.forEach((value, i) => {
        const inner = rule ? Object.assign(Object.create(scope), { [item]: value }) : scope;
        if (!copies[i]) {
          copies[i] = bindCopy(source);
          marker.before(...copies[i].nodes);
        }
        copies[i].update(inner);
      });
    },
    remove() {
      while (copies.length) copies.pop().remove();
      marker.remove();
    }
  };
}

function bind(source) {
  if (source.nodeType === Node.TEXT_NODE) return bindText(source);
  if (source.nodeType !== Node.ELEMENT_NODE) return { nodes: [], update() {}, remove() {} };
  return source.hasAttribute('data-if') || source.hasAttribute('data-for') ? bindBlock(source) : bindElement(source);
}

/* Base class: call setState() to change something, and the page follows. */
class View {
  constructor(props) { this.props = props; }

  setState(change) {
    Object.assign(this.state, typeof change === 'function' ? change(this.state) : change);
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => { this.queued = false; this.refresh(); });
  }

  refresh() { if (this.parts) for (const part of this.parts) part.update(this.values()); }

  mount(template, target) {
    this.parts = [...template.content.childNodes].map(bind);
    for (const part of this.parts) target.append(...part.nodes);
    this.refresh();
    this.mounted();
  }
}
