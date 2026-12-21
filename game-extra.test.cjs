const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const regels = require("./game-rules.js");

const bron = fs.readFileSync(path.join(__dirname, "game-extra.js"), "utf8");

function laad(p5, willekeurig = Math.random) {
  const venster = { p5, GameRules: regels };
  const wiskunde = Object.create(Math);
  wiskunde.random = willekeurig;
  vm.runInNewContext(bron, {
    window: venster,
    document: { createElement: () => ({ style: {} }), body: { append() {} } },
    Math: wiskunde,
    performance: { now: () => 100 }
  });
  return venster.GameExtra;
}

function context(beelden, teksten) {
  return {
    W: 1600, H: 900, deel: [],
    g: { drawImage: (...args) => beelden.push(args) },
    tekst: (...args) => teksten.push(args),
    balk() {},
    nm: p => p.naam
  };
}

const status = (wijzigingen = {}) => ({
  fase: "bouw", delen: 0, nodig: 3, ronde: 1, tot: 0, gedaan: true, laatste: false, eruit: new Set(), ...wijzigingen
});

function beurt(spel, speler) {
  const S = { fase: "bouw", beurt: -1, volgorde: [speler], eruit: new Set(), log: new Map([[speler, []]]) };
  const c = { deel: [speler], niveau: "normaal", meld() {}, piep() {} };
  spel.update("saboteur", S, 0, c);
  return { S, c };
}

test("Saboteur vraagt drie raketdelen per deelnemer", () => {
  const deelnemers = Array.from({ length: 4 }, (_, i) => ({ naam: "Speler " + i }));
  const S = {};
  laad(undefined).init("saboteur", S, { deel: deelnemers });
  assert.equal(S.nodig, 12);
});

test("Saboteur behoudt de raketfallback zonder p5.js", () => {
  const beelden = [], teksten = [];
  laad(undefined).draw("saboteur", status(), 100, context(beelden, teksten));
  assert.equal(beelden.length, 0);
  assert.ok(teksten.some(args => args[0] === "🚀"));
});

test("Saboteur bouwt de raket met voortgang en toont een openbare misser", () => {
  const canvas = {}, beelden = [], teksten = [], kleuren = [], driehoeken = [], cirkels = [];
  function P5(schets) {
    const p = {
      width: 0, height: 0,
      pixelDensity() {},
      createCanvas(w, h) { this.width = w; this.height = h; return { elt: canvas }; },
      noLoop() {}, clear() {}, push() {}, translate() {}, noStroke() {},
      fill(k) { kleuren.push(k); }, ellipse() {}, triangle(...args) { driehoeken.push(args); }, rect() {},
      circle(...args) { cirkels.push(args); }, noFill() {}, stroke(k) { kleuren.push(k); }, strokeWeight() {}, line() {}, pop() {}
    };
    schets(p);
    p.setup();
    this.redraw = () => p.draw();
  }
  const spel = laad(P5), ctx = context(beelden, teksten);
  spel.draw("saboteur", status(), 100, ctx);
  assert.equal(driehoeken.length, 0);
  assert.equal(cirkels.length, 0);
  assert.ok(kleuren.includes("#ff3155"));
  spel.draw("saboteur", status({ delen: 3, laatste: true }), 200, ctx);
  assert.equal(beelden.length, 2);
  assert.equal(beelden[0][0], canvas);
  assert.ok(driehoeken.length > 0);
  assert.ok(cirkels.length > 0);
  assert.ok(!teksten.some(args => args[0] === "🚀"));
});

test("Saboteur wisselt per beurt tussen makkelijke en moeilijke timing", () => {
  const speler = { naam: "Speler" };
  const makkelijk = laad(undefined, () => 0.1), makkelijkeBeurt = beurt(makkelijk, speler);
  const makkelijkeView = makkelijk.view("saboteur", makkelijkeBeurt.S, speler);
  assert.equal(makkelijkeView.moeilijkheid, "makkelijk");
  assert.equal(makkelijkeView.tempo, 1100);
  assert.equal(makkelijkeView.marge, 0.18);
  makkelijk.invoer("saboteur", makkelijkeBeurt.S, speler, { mik: makkelijkeView.doel + makkelijkeView.marge - 0.01 }, makkelijkeBeurt.c);
  assert.equal(makkelijkeBeurt.S.laatste, true);

  const moeilijk = laad(undefined, () => 0.99), moeilijkeBeurt = beurt(moeilijk, speler);
  const moeilijkeView = moeilijk.view("saboteur", moeilijkeBeurt.S, speler);
  assert.equal(moeilijkeView.moeilijkheid, "moeilijk");
  assert.equal(moeilijkeView.tempo, 550);
  assert.equal(moeilijkeView.marge, 0.07);
  moeilijk.invoer("saboteur", moeilijkeBeurt.S, speler, { mik: moeilijkeView.doel + moeilijkeView.marge + 0.01 }, moeilijkeBeurt.c);
  assert.equal(moeilijkeBeurt.S.laatste, false);
});

test("Saboteur wordt bij beide eindes onthuld en de juiste partij wint", () => {
  for (const soort of ["bouwers", "saboteur"]) {
    const speler = { naam: "Bouwer", kleur: "#fff" }, saboteur = { naam: "Sam", kleur: "#f00" };
    const c = {
      deel: [speler, saboteur], niveau: "normaal", meld() {}, piep() {},
      klaar(winnaars, titel) { this.uitslag = { winnaars, titel }; }
    };
    const S = {
      fase: soort === "bouwers" ? "bouw" : "onthul", beurt: 0, wie: speler,
      sabo: saboteur, delen: 3, nodig: 3, gedaan: true, tot: 0,
      ronde: 5, eruit: new Set(soort === "saboteur" ? [speler] : []),
      volgorde: [speler], log: new Map([[speler, []], [saboteur, []]])
    };
    const spel = laad(undefined);
    spel.update("saboteur", S, 1, c);
    assert.equal(S.fase, "finale");
    assert.equal(S.eindsoort, soort);
    assert.equal(spel.view("saboteur", S, speler).naam, "Sam");
    if (soort === "bouwers") assert.equal(S.eindreden, "raket");
    spel.update("saboteur", S, S.tot + 1, c);
    assert.ok(c.uitslag.titel.includes(soort === "bouwers" ? "BOUWERS" : "SABOTEUR"));
    assert.ok(c.uitslag.titel.length <= 20);
    assert.equal(c.uitslag.winnaars.map(p => p.naam).join(","), soort === "bouwers" ? "Bouwer" : "Sam");
  }
});

test("Finale laat de raket wegvliegen of ontploffen", () => {
  const maakScene = () => {
    const vormen = { driehoeken: [], cirkels: [], lijnen: [] }, beelden = [], teksten = [], canvas = {};
    function P5(schets) {
      const p = {
        width: 0, height: 0,
        pixelDensity() {},
        createCanvas(w, h) { this.width = w; this.height = h; return { elt: canvas }; },
        noLoop() {}, clear() {}, push() {}, translate() {}, noStroke() {}, fill() {},
        ellipse() {}, rect() {},
        triangle(...args) { vormen.driehoeken.push(args); },
        circle(...args) { vormen.cirkels.push(args); },
        noFill() {}, stroke() {}, strokeWeight() {},
        line(...args) { vormen.lijnen.push(args); }, pop() {}
      };
      schets(p); p.setup(); this.redraw = () => p.draw();
    }
    return { spel: laad(P5), vormen, beelden, teksten, ctx: context(beelden, teksten) };
  };
  const bouwers = maakScene();
  bouwers.spel.draw("saboteur", { fase: "finale", delen: 3, nodig: 3, sabo: { naam: "Sam", kleur: "#f00" }, eindsoort: "bouwers", eindVan: 0 }, 3200, bouwers.ctx);
  assert.ok(bouwers.vormen.driehoeken.some(vorm => vorm.some((waarde, i) => i % 2 && waarde < 0)));
  assert.ok(bouwers.teksten.some(args => args[0].includes("De saboteur was")));

  const saboteur = maakScene();
  saboteur.spel.draw("saboteur", { fase: "finale", delen: 1, nodig: 3, sabo: { naam: "Sam", kleur: "#f00" }, eindsoort: "saboteur", eindVan: 0 }, 1000, saboteur.ctx);
  assert.equal(saboteur.vormen.driehoeken.length, 0);
  assert.ok(saboteur.vormen.cirkels.length >= 2);
  assert.ok(saboteur.vormen.lijnen.length >= 8);
  assert.ok(saboteur.teksten.some(args => args[0].includes("De saboteur was")));
});
