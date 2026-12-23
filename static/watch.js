const $ = (id) => document.getElementById(id),
  all = (s) => [...document.querySelectorAll(s)];
const my = document.documentElement.lang === "my";
const translations = JSON.parse($("labels")?.textContent || "{}");
function tr(name) {
  if (!my) return name;
  return Object.hasOwn(translations, name) ? translations[name] : name;
}
const dark = document.documentElement.classList.contains("dark");
if (dark && $("theme")) $("theme").firstChild.dataset.lucide = "sun";
lucide.createIcons();
$("theme")?.addEventListener("click", () => {
  localStorage.setItem("watchTheme", dark ? "light" : "dark");
  location.reload();
});
for (const id of ["menu", "veil"])
  $(id)?.addEventListener("click", () =>
    document.body.classList.toggle("expanded"),
  );
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") document.body.classList.remove("expanded");
  if ((e.metaKey || e.ctrlKey) && e.key === "k") {
    e.preventDefault();
    document.querySelector(".search input")?.focus();
  }
});
async function bindStaticFilters() {
  if (!window.MEW_STATIC_ROOT) return;
  const form = document.querySelector("form.filters");
  if (!form || location.pathname.includes("/explorer/")) return;
  const filterNames = [
    "q", "category", "region", "status", "source", "evidence_type",
    "language", "from", "to", "sort", "tree", "wood_form",
  ];
  const params = new URLSearchParams(location.search);
  for (const control of form.elements) {
    if (control.name && params.has(control.name) && control.type !== "checkbox")
      control.value = params.get(control.name);
  }
  const panel = document.createElement("section");
  panel.className = "card static-results";
  panel.hidden = true;
  panel.setAttribute("aria-live", "polite");
  form.insertAdjacentElement("afterend", panel);
  let records;
  try {
    const response = await fetch(
      window.MEW_STATIC_ROOT + "/static/filter-reports-" +
        (my ? "my" : "en") + ".json",
    );
    if (!response.ok) throw new Error("Public filter index unavailable");
    records = await response.json();
  } catch {
    form.addEventListener("submit", (event) => event.preventDefault());
    panel.hidden = true;
    return;
  }

  function apply(values) {
    panel.hidden = false;
    for (const card of document.querySelectorAll("a.story")) card.hidden = true;
    for (const pager of document.querySelectorAll(".pager")) pager.hidden = true;
    const term = (values.get("q") || "").trim().toLocaleLowerCase();
    const selectedCategory = values.get("category") || "";
    const currentPath = location.pathname;
    const fixedTopic = currentPath.includes("/timber/")
      ? "timber"
      : currentPath.includes("/wildlife/") ? "wildlife" : "";
    let matches = records.filter((item) => {
      if (fixedTopic && item.category_key !== fixedTopic) return false;
      if (selectedCategory && item.category_key !== selectedCategory) return false;
      if (term && !item.search.toLocaleLowerCase().includes(term)) return false;
      if (values.get("region") && item.region_key !== values.get("region")) return false;
      if (values.get("status") && item.status_key !== values.get("status")) return false;
      if (values.get("source") && !item.sources.includes(values.get("source"))) return false;
      if (values.get("evidence_type") && !item.source_types.includes(values.get("evidence_type"))) return false;
      if (values.get("language") && item.language !== values.get("language")) return false;
      if (values.get("from") && (!item.published || item.published < values.get("from"))) return false;
      if (values.get("to") && (!item.published || item.published > values.get("to"))) return false;
      if (values.get("tree") && !item.trees.includes(values.get("tree"))) return false;
      if (values.get("wood_form") && !item.wood_forms.includes(values.get("wood_form"))) return false;
      return true;
    });
    const sort = values.get("sort") || "-published";
    if (sort === "published") matches.sort((a, b) => a.published.localeCompare(b.published));
    else if (sort === "category__name") matches.sort((a, b) => a.category.localeCompare(b.category));
    else if (sort === "status") matches.sort((a, b) => a.status.localeCompare(b.status));
    else if (sort === "location__name") matches.sort((a, b) => a.region.localeCompare(b.region));
    else if (sort === "-collected") matches.sort((a, b) => b.collected.localeCompare(a.collected));
    else matches.sort((a, b) => b.published.localeCompare(a.published));

    panel.replaceChildren();
    const head = document.createElement("div");
    head.className = "head";
    const heading = document.createElement("h2");
    heading.textContent = tr("Reports");
    const count = document.createElement("span");
    count.textContent = String(matches.length);
    head.append(heading, count);
    panel.append(head);
    if (!matches.length) {
      const empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = tr("No matching reports");
      panel.append(empty);
      return;
    }
    for (const item of matches) {
      const card = document.createElement("a");
      card.className = "story";
      card.href = window.MEW_STATIC_ROOT + (my ? "/my" : "") +
        "/incident/" + encodeURIComponent(item.id) + "/";
      const meta = document.createElement("div");
      meta.className = "meta";
      const category = document.createElement("span");
      category.className = "topic " + item.category_key;
      category.textContent = item.category;
      const date = document.createElement("span");
      date.textContent = item.published || tr("Undated");
      meta.append(category, date);
      const title = document.createElement("strong");
      title.textContent = item.title;
      const byline = document.createElement("div");
      byline.className = "byline";
      byline.textContent = [item.sources.join(" · "), item.region, item.status]
        .filter(Boolean).join(" · ");
      card.append(meta, title, byline);
      panel.append(card);
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = new URLSearchParams(new FormData(form));
    const query = new URLSearchParams();
    for (const name of filterNames)
      if (values.get(name)) query.set(name, values.get(name));
    const queryString = query.toString();
    history.pushState({}, "", location.pathname + (queryString ? "?" + queryString : ""));
    apply(query);
  });
  if (filterNames.some((name) => params.has(name))) apply(params);
  window.addEventListener("popstate", () => {
    const current = new URLSearchParams(location.search);
    for (const control of form.elements) {
      if (control.name && control.type !== "checkbox")
        control.value = current.get(control.name) || "";
    }
    if (filterNames.some((name) => current.has(name))) apply(current);
    else {
      panel.replaceChildren();
      panel.hidden = true;
      document.querySelectorAll("a.story, .pager").forEach((item) => { item.hidden = false; });
    }
  });
}
bindStaticFilters();
if ($("next")) {
  function tick() {
    let t = Math.ceil((new Date($("next").dataset.next) - Date.now()) / 60000);
    if (my) {
      $("next").textContent =
        t > 0
          ? Math.floor(t / 60) + " နာရီ " + (t % 60) + " မိနစ်အတွင်း"
          : "ယခု · မှတ်တမ်းကြည့်ရန်";
      return;
    }
    $("next").textContent =
      t > 0
        ? "in " +
          Math.floor(t / 60) +
          "h " +
          String(t % 60).padStart(2, "0") +
          "m"
        : "now · check collection log";
  }
  tick();
  setInterval(tick, 30000);
}
const palette = [
  "#197254",
  "#ce8c43",
  "#488fac",
  "#9762a4",
  "#a4b956",
  "#70827b",
];
if ($("charts")) {
  const data = JSON.parse($("charts").textContent);
  Chart.defaults.color = dark ? "#b7c7be" : "#5a6b64";
  Chart.defaults.font.family = "Inter, Myanmar, sans-serif";
  Chart.defaults.borderColor = dark ? "#354740" : "#e9eeeb";
  function draw(el, key) {
    Chart.getChart(el)?.destroy();
    const values = data[key] || {},
      donut = ["Categories", "Review status"].includes(key);
    const trend = key.includes("timeline") || key.includes("year");
    el.setAttribute(
      "aria-label",
      tr(key) +
        " · " +
        Object.entries(values)
          .map(([k, v]) => tr(k) + " " + v)
          .join(", "),
    );
    new Chart(el, {
      type: donut ? "doughnut" : trend ? "line" : "bar",
      data: {
        labels: Object.keys(values).map(tr),
        datasets: [
          {
            label: tr(key),
            data: Object.values(values),
            backgroundColor: donut ? palette : trend ? "#3f9c761c" : palette[0],
            borderColor: donut ? (dark ? "#19251f" : "white") : palette[0],
            pointBackgroundColor: palette[0],
            borderWidth: 2,
            tension: 0.26,
            fill: trend,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
          legend: {
            display: donut,
            position: "right",
            labels: { usePointStyle: true, boxHeight: 8 },
          },
        },
        scales: donut
          ? {}
          : {
              x: { grid: { display: false }, ticks: { maxTicksLimit: 10 } },
              y: { beginAtZero: true, ticks: { precision: 0 } },
            },
      },
    });
  }
  all("[data-chart]").forEach((el) => draw(el, el.dataset.chart));
  $("trend")?.addEventListener("change", (e) =>
    draw(document.querySelector("canvas[data-chart]"), e.target.value),
  );
}
async function mapView() {
  const points = JSON.parse($("points").textContent),
    large = !!$("timeline");
  const map = L.map("map", {
    zoomControl: false,
    zoomSnap: 0.1,
    zoomDelta: 0.7,
    scrollWheelZoom: large,
    minZoom: 4,
    maxZoom: 10,
    maxBounds: [
      [3, 79],
      [37, 116],
    ],
    attributionControl: false,
  });
  if (large) {
    map.createPane("land").style.zIndex = 250;
    map.createPane("satellite-loss").style.zIndex = 330;
  }
  L.control.zoom({ position: "topright" }).addTo(map);
  L.control
    .attribution({ prefix: false })
    .addTo(map)
    .addAttribution("Natural Earth · geoBoundaries CC BY 4.0");
  function fit() {
    map.fitBounds(
      [
        [9.4, 92],
        [28.6, 101.4],
      ],
      { padding: [10, 14], animate: false },
    );
  }
  fit();
  $("fit").onclick = fit;
  const [land, states, towns] = await Promise.all(
    ["land", "states", "towns"].map((name) =>
      fetch(window.MEW_STATIC_ROOT + "/static/" + name + ".json").then((r) => r.json()),
    ),
  );
  L.geoJSON(land, {
    interactive: false,
    pane: large ? "land" : "overlayPane",
    style: {
      color: dark ? "#42504a" : "#cfdbcf",
      weight: 1,
      fillColor: dark ? "#293b32" : "#f1f1e8",
      fillOpacity: 1,
    },
  }).addTo(map);
  const regions = L.geoJSON(states, {
    style: {
      color: dark ? "#69887a" : "#90ac98",
      weight: 1,
      fillColor: dark ? "#2d5041" : "#c8dec9",
      fillOpacity: large ? ($("region-fill").checked ? 1 : 0) : 1,
    },
    onEachFeature: (f, layer) => {
      layer.bindTooltip(f.properties.name);
      layer.on("click", () => map.fitBounds(layer.getBounds()));
    },
  }).addTo(map);
  const labels = L.layerGroup().addTo(map);
  function label(x, y, text, kind = "") {
    const span = document.createElement("span");
    span.textContent = tr(text);
    labels.addLayer(
      L.marker([x, y], {
        interactive: false,
        keyboard: false,
        zIndexOffset: -1200,
        icon: L.divIcon({
          className: "maplabel " + kind,
          iconSize: [0, 0],
          html: span,
        }),
      }),
    );
  }
  function relabel() {
    labels.clearLayers();
    const z = map.getZoom();
    for (const [name, x, y] of [
      ["China", 24.5, 102.8],
      ["India", 24, 89.2],
      ["Thailand", 15.8, 101.6],
      ["Laos", 20, 103.1],
      ["Bangladesh", 22.9, 90.4],
      ["Bay of Bengal", 16.1, 90.5],
      ["Andaman Sea", 10.5, 94.7],
    ])
      label(x, y, name, "country");
    for (const f of states) {
      const { center, name } = f.properties;
      if (
        z >= 6.4 ||
        ![
          "Kayah",
          "Mon",
          "Yangon",
          "Bago",
          "Chin",
          "Kayin",
          "Magway",
          "Sagaing",
          "Ayeyarwady",
        ].includes(name)
      ) {
        label(
          center[0] -
            (points.some((p) => p.region === name) ? 15 * 2 ** (-z + 1) : 0),
          center[1],
          name,
        );
      }
    }
    if (z >= 8)
      for (const [name, x, y] of towns)
        if (map.getBounds().contains([x, y])) label(x, y, name);
  }
  relabel();
  map.on("zoomend moveend", relabel);
  const cluster = new L.MarkerClusterGroup({
    maxClusterRadius: 31,
    showCoverageOnHover: false,
    spiderfyOnMaxZoom: true,
    iconCreateFunction: (c) =>
      L.divIcon({
        html: String(c.getChildCount()),
        className: "cluster",
        iconSize: [34, 34],
      }),
  });
  let heat,
    lossTiles,
    lossTilesYear,
    forestClassTiles,
    mode = "pins";
  const forest = large ? JSON.parse($("forest-data").textContent) : null;
  const number = new Intl.NumberFormat(my ? "my-MM" : "en-US", {
    maximumFractionDigits: 1,
  });
  function forestHistory() {
    if (!forest || !$("forest-history-chart")) return;
    const annual = forest.forest_area_fao.map((row) => ({
      x: row.year,
      y: row.area_mha,
    }));
    const historic = forest.historical_observations.map((row) => ({
      x: row.year,
      y: row.area_mha,
      label: row.label,
      note: row.note,
      percent: row.forest_cover_percent,
    }));
    const sources = $("forest-sources");
    for (const source of Object.values(forest.sources)) {
      const link = document.createElement("a");
      link.href = source.url;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = source.name + " ↗";
      sources.append(link);
    }
    Chart.defaults.color = dark ? "#b7c7be" : "#5a6b64";
    Chart.defaults.font.family = "Inter, Myanmar, sans-serif";
    Chart.defaults.borderColor = dark ? "#354740" : "#e9eeeb";
    new Chart($("forest-history-chart"), {
      type: "line",
      data: {
        datasets: [
          {
            label: tr("FAO FRA / WDI annual forest-area estimates"),
            data: annual,
            borderColor: "#197254",
            backgroundColor: "#19725418",
            pointRadius: 1.5,
            pointHoverRadius: 4,
            borderWidth: 2,
            tension: 0.12,
          },
          {
            type: "scatter",
            label: tr("Historical benchmarks · mixed methods"),
            data: historic,
            backgroundColor: "#ce8c43",
            borderColor: "#ce8c43",
            pointRadius: 5,
            pointHoverRadius: 7,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        parsing: false,
        interaction: { mode: "nearest", intersect: true },
        plugins: {
          legend: { display: true, labels: { usePointStyle: true, boxHeight: 7 } },
          tooltip: {
            callbacks: {
              title: (items) => {
                const point = items[0]?.raw;
                return point ? `${point.x} · ${point.label || tr("Annual estimate")}` : "";
              },
              label: (item) => {
                const point = item.raw;
                return `${number.format(point.y)} ${tr("million hectares")}` +
                  (point.percent == null ? "" : ` · ${point.percent}%`);
              },
              afterBody: (items) => items[0]?.raw?.note || "",
            },
          },
        },
        scales: {
          x: {
            type: "linear",
            min: 1960,
            max: Math.max(...annual.map((point) => point.x)),
            title: { display: true, text: tr("Year") },
            ticks: { stepSize: 10, callback: (value) => String(value) },
            grid: { display: false },
          },
          y: {
            title: { display: true, text: tr("Million hectares") },
            ticks: { callback: (value) => number.format(value) },
          },
        },
      },
    });
  }
  function exportForestData() {
    if (!forest) return;
    const records = [["year", "series", "region", "value", "unit", "source", "source_url", "definition"]];
    const add = (year, series, region, value, unit, sourceKey, definition = "") => {
      const source = forest.sources[sourceKey] || {};
      records.push([year, series, region, value, unit, source.name || sourceKey, source.url || "", definition]);
    };
    for (const row of forest.forest_area_fao) {
      add(row.year, "Forest area (FAO/WDI estimate)", "Myanmar", row.area_mha, "million hectares", "fao_wdi");
    }
    for (const row of forest.historical_observations) {
      add(row.year, "Historical forest-area benchmark", "Myanmar", row.area_mha, "million hectares", row.source, `${row.label}. ${row.note}`);
    }
    for (const row of forest.tree_cover_loss.annual_loss_ha) {
      add(row.year, "Annual tree-cover loss", "Myanmar", row.area_ha, "hectares", "gfw_loss", `Dataset ${forest.tree_cover_loss.dataset_version}; canopy threshold ${forest.tree_cover_loss.canopy_threshold_percent}%`);
    }
    for (const region of forest.tree_cover_loss.regions) {
      for (const row of region.annual_loss_ha) {
        add(row.year, "Annual tree-cover loss", region.name, row.area_ha, "hectares", "gfw_loss", `Dataset ${forest.tree_cover_loss.dataset_version}; canopy threshold ${forest.tree_cover_loss.canopy_threshold_percent}%`);
      }
    }
    const csv = "\uFEFF" + records.map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "myanmar-forest-area-and-tree-cover-loss.csv";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function updateForest(year) {
    if (!forest) return;
    const selectedYear = Number(year);
    const loss = forest.tree_cover_loss;
    const layerMode = $("forest-map-layer").value;
    const historical = forest.historical_observations.find(
      (row) => row.year === selectedYear,
    );
    const annualArea = forest.forest_area_fao.find(
      (row) => row.year === selectedYear,
    );
    const latestArea = forest.forest_area_fao.at(-1);
    const area = historical || annualArea || (selectedYear > latestArea.year ? latestArea : null);
    $("forest-area-value").textContent = area
      ? `${number.format(area.area_mha)} ${tr("million hectares")}`
      : "—";
    $("forest-area-period").textContent = historical
      ? `${tr("Historical benchmark")} · ${historical.year}`
      : annualArea
        ? `${tr("FAO estimate")} · ${annualArea.year}`
        : selectedYear > latestArea.year
          ? `${tr("Latest estimate")} · ${latestArea.year}`
          : tr("No annual forest-area estimate for this year");
    const annualLossYear = selectedYear >= loss.start_year
      ? Math.min(selectedYear, loss.end_year)
      : null;
    const annualLoss = annualLossYear == null
      ? null
      : loss.annual_loss_ha.find((row) => row.year === annualLossYear);
    $("forest-loss-value").textContent = annualLoss
      ? `${number.format(annualLoss.area_ha)} ha`
      : "—";
    $("forest-loss-period").textContent = annualLossYear == null
      ? tr("No satellite data before 2001")
      : selectedYear > loss.end_year
        ? `${tr("Latest complete annual loss")} · ${annualLossYear}`
        : `${tr("Annual satellite loss")} · ${annualLossYear}`;
    const through = selectedYear >= loss.start_year
      ? Math.min(selectedYear, loss.end_year)
      : null;
    const showLoss = layerMode === "loss" && through != null;
    const classLegend = $("forest-class-legend");
    const key = $("forest-map-key");
    if (forestClassTiles && layerMode !== "classes") {
      map.removeLayer(forestClassTiles);
      forestClassTiles = null;
    }
    if (lossTiles && (!showLoss || through !== lossTilesYear)) {
      map.removeLayer(lossTiles);
      lossTiles = null;
      lossTilesYear = null;
    }
    if (layerMode === "classes") {
      if (!forestClassTiles) {
        forestClassTiles = L.tileLayer.wms(
          "https://data.opendevelopmentmekong.net/geoserver/wms",
          {
            layers: "ODMekong:myanmar_forestchange_2002to2014",
            styles: "",
            format: "image/png",
            transparent: true,
            version: "1.1.1",
            pane: "satellite-loss",
            opacity: 0.92,
            attribution: "Open Development Myanmar · forest cover change 2002–2014",
          },
        ).addTo(map);
      }
      classLegend.hidden = false;
      key.hidden = true;
      $("forest-note").textContent = tr("Forest classes show a fixed 2002–2014 assessment. Shifting cultivation is not a separate class; related changes are grouped under degraded forest.");
    } else if (layerMode === "loss" && showLoss) {
      classLegend.hidden = true;
      key.hidden = false;
      key.querySelector("span").textContent = tr("Pink shows cumulative tree-cover loss from 2001");
      if (!lossTiles) {
        lossTiles = L.tileLayer(
          `https://tiles.globalforestwatch.org/umd_tree_cover_loss/v1.13/dynamic/{z}/{x}/{y}.png?start_year=${loss.start_year}&end_year=${through}&tree_cover_density_threshold=${loss.canopy_threshold_percent}&render_type=true_color`,
          {
            pane: "satellite-loss",
            opacity: 0.78,
            attribution: "UMD GLAD / Global Nature Watch (formerly Global Forest Watch) · tree-cover loss",
            maxNativeZoom: 12,
          },
        ).addTo(map);
        lossTilesYear = through;
      }
      $("forest-note").textContent = selectedYear > loss.end_year
        ? tr("Latest complete satellite data is") + ` ${loss.end_year}. ` +
          tr("Satellite map: cumulative loss through") + ` ${loss.end_year}. ` +
          tr("No complete annual satellite data are available for") + ` ${selectedYear}.`
        : tr("Satellite map: cumulative loss through") + ` ${through}. ` +
          tr("Regional table: annual loss in") + ` ${through}.`;
    } else if (layerMode === "loss") {
      classLegend.hidden = true;
      key.hidden = true;
      $("forest-note").textContent = tr("There is no annual spatial satellite tree-cover loss layer before 2001. Historical points below are national benchmarks, not mapped incident locations.");
    } else {
      classLegend.hidden = true;
      key.hidden = true;
      $("forest-note").textContent = tr("No satellite overlay selected.");
    }
    const tableYear = selectedYear >= loss.start_year
      ? Math.min(selectedYear, loss.end_year)
      : null;
    $("forest-year").textContent = tableYear ?? tr("No satellite data");
    const body = $("forest-regions");
    body.replaceChildren();
    if (tableYear == null) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 2;
      cell.textContent = tr("Annual regional satellite loss is available from 2001.");
      row.append(cell);
      body.append(row);
      return;
    }
    const rows = forest.tree_cover_loss.regions
      .map((region) => ({
        name: region.name,
        area: region.annual_loss_ha.find((entry) => entry.year === tableYear)?.area_ha || 0,
      }))
      .sort((a, b) => b.area - a.area);
    const total = loss.annual_loss_ha.find((entry) => entry.year === tableYear)?.area_ha || 0;
    for (const item of [{ name: "Myanmar total", area: total, total: true }, ...rows]) {
      const row = document.createElement("tr");
      if (item.total) row.className = "total";
      const name = document.createElement("td");
      const area = document.createElement("td");
      name.textContent = tr(item.name);
      area.textContent = number.format(item.area);
      row.append(name, area);
      body.append(row);
    }
  }
  const markerIcons = {
    timber: "trees",
    wildlife: "paw-print",
  };
  function update() {
    cluster.clearLayers();
    if (map.hasLayer(cluster)) map.removeLayer(cluster);
    if (heat) map.removeLayer(heat);
    const selected = all(".legend input:checked").map((el) => el.value),
      year = $("timeline")?.value,
      layer = $("layer")?.value;
    const shown = points.filter(
      (p) =>
        selected.includes(p.cat) &&
        (!year || p.when.slice(0, 4) <= year) &&
        (!layer || p[layer]),
    );
    if (large) $("through").textContent = year;
    updateForest(year || forest?.tree_cover_loss.end_year);
    $("mapcount").textContent = my
      ? $("mapcount").dataset.total + " ခုအနက် " + shown.length + " ခုကို ပြထားသည်"
      : shown.length +
        " of " +
        $("mapcount").dataset.total +
        " mapped" +
        (shown.length < points.length
          ? " · " + (points.length - shown.length) + " hidden"
          : "");
    if (mode === "heat") {
      heat = new L.HeatLayer(
        shown.map((p) => [p.y, p.x, 1]),
        { radius: 24, maxZoom: 6, minOpacity: 0.58 },
      ).addTo(map);
      return;
    }
    for (const p of shown) {
      const icon = document.createElement("i");
      icon.dataset.lucide = markerIcons[p.cat] || "leaf";
      const marker = L.marker([p.y, p.x], {
        title: p.title,
        icon: L.divIcon({
          className: "pin " + p.cat,
          html: icon,
          iconSize: [30, 30],
        }),
      });
      const popup = document.createElement("div");
      for (const [tag, value] of [
        ["strong", p.title],
        ["p", [p.region, p.when, p.category, p.status].map(tr).join(" · ")],
        ["p", p.text],
        ["p", p.sources],
        ["a", tr("Read more →")],
      ]) {
        const el = document.createElement(tag);
        el.textContent = value;
        if (tag === "a") el.href = window.MEW_STATIC_ROOT + (my ? "/my" : "") + "/incident/" + p.id + "/";
        popup.append(el);
      }
      marker.bindPopup(popup);
      cluster.addLayer(marker);
    }
    cluster.addTo(map);
    lucide.createIcons();
  }
  cluster.on("animationend spiderfied", () => lucide.createIcons());
  map.on("zoomend", () => lucide.createIcons());
  for (const key of ["pins", "heat"])
    $(key).onclick = () => {
      mode = key;
      for (const k of ["heat", "pins"]) $(k).classList.toggle("on", mode === k);
      update();
    };
  all(".legend input,#timeline,#layer").forEach((el) => (el.oninput = update));
  $("forest-map-layer")?.addEventListener("change", update);
  $("forest-export")?.addEventListener("click", exportForestData);
  $("region-fill")?.addEventListener("change", () =>
    regions.setStyle({ fillOpacity: $("region-fill").checked ? 1 : 0 }),
  );
  if (large)
    $("full").onclick = () =>
      document.fullscreenElement
        ? document.exitFullscreen()
        : document.querySelector(".cartography").requestFullscreen();
  new ResizeObserver(() => map.invalidateSize()).observe($("map"));
  forestHistory();
  update();
}
if ($("map"))
  mapView().catch((e) => {
    $("mapcount").textContent = tr("Map unavailable");
    console.error(e);
  });

// Use real links from the timber guide and preserve the selected tree on a language change.
if (document.querySelector(".lightbox")) {
  const openPhoto = () => {
    const dialog = $("photo-" + location.hash.slice(1));
    const current = document.querySelector(".lightbox[open]");
    if (current && current !== dialog) current.close();
    if (dialog?.matches(".lightbox") && !dialog.open) dialog.showModal();
  };
  for (const button of all("[data-photo]")) {
    button.onclick = () => {
      location.hash = button.dataset.photo;
    };
  }
  for (const dialog of all(".lightbox")) {
    const choices = [...dialog.querySelectorAll(".thumbnails button")];
    const photos = [...dialog.querySelectorAll("figure")];
    choices.forEach((button, index) => {
      button.onclick = () => {
        choices.forEach((item, i) => {
          item.setAttribute("aria-pressed", i === index);
          photos[i].hidden = i !== index;
        });
      };
    });
    dialog.addEventListener("close", () => {
      if ("photo-" + location.hash.slice(1) === dialog.id)
        history.replaceState(null, "", location.pathname + location.search);
    });
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close();
    };
  }
  window.addEventListener("hashchange", openPhoto);
  openPhoto();
}
document.querySelector(".locale")?.addEventListener("submit", (e) => {
  e.currentTarget.elements.next.value =
    location.pathname + location.search + location.hash;
});
