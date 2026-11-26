(function () {
  "use strict";

  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  });

  const decimal = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 1
  });

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function num(value, fallback = 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function field(id, label, options = {}) {
    return {
      id,
      label,
      type: options.type || "number",
      defaultValue: options.defaultValue ?? 0,
      min: options.min,
      max: options.max,
      step: options.step ?? 1,
      suffix: options.suffix || "",
      help: options.help || "",
      options: options.options || [],
      group: options.group || "Project details",
      span: options.span || "half"
    };
  }

  function result({ low, high, metrics, assumptions, formula }) {
    return {
      range: `${money.format(Math.max(0, Math.round(low)))}–${money.format(Math.max(0, Math.round(high)))}`,
      metrics,
      assumptions,
      formula
    };
  }

  const calculators = {
    "concrete-slab-cost": {
      name: "Concrete slab cost calculator",
      shortName: "Concrete slab",
      eyebrow: "Concrete & masonry",
      summary: "Estimate concrete volume, material, labor, and a realistic slab budget.",
      fields: [
        field("length", "Slab length", { defaultValue: 24, min: 1, step: 0.5, suffix: "ft", group: "Dimensions" }),
        field("width", "Slab width", { defaultValue: 12, min: 1, step: 0.5, suffix: "ft", group: "Dimensions" }),
        field("thickness", "Slab thickness", { defaultValue: 4, min: 2, max: 24, step: 0.5, suffix: "in", group: "Dimensions" }),
        field("waste", "Waste allowance", { defaultValue: 10, min: 0, max: 30, suffix: "%", group: "Dimensions" }),
        field("mixCost", "Ready-mix price", { defaultValue: 175, min: 50, max: 500, step: 5, suffix: "/yd³", group: "Pricing" }),
        field("labor", "Labor and prep", { defaultValue: 8.5, min: 0, max: 30, step: 0.25, suffix: "/ft²", group: "Pricing" }),
        field("extras", "Forms, rebar, and finishing", { defaultValue: 900, min: 0, step: 50, suffix: "$", group: "Pricing", span: "full" })
      ],
      calculate(values) {
        const length = Math.max(0, num(values.length));
        const width = Math.max(0, num(values.width));
        const thickness = clamp(num(values.thickness), 2, 24);
        const waste = clamp(num(values.waste), 0, 30);
        const mixCost = Math.max(0, num(values.mixCost));
        const laborRate = Math.max(0, num(values.labor));
        const extras = Math.max(0, num(values.extras));
        const area = length * width;
        const cubicFeet = area * (thickness / 12);
        const cubicYards = (cubicFeet / 27) * (1 + waste / 100);
        const material = cubicYards * mixCost;
        const labor = area * laborRate;
        const subtotal = material + labor + extras;
        return result({
          low: subtotal * 0.92,
          high: subtotal * 1.18,
          metrics: [
            { label: "Slab area", value: `${decimal.format(area)} ft²` },
            { label: "Concrete to order", value: `${decimal.format(cubicYards)} yd³` },
            { label: "Material estimate", value: money.format(material) }
          ],
          assumptions: [
            "Ready-mix is practical for slabs above roughly 2 cubic yards; small pours may use bagged concrete instead.",
            "Assumes a level, accessible site, basic reinforcement, standard finish, and no major grading.",
            "Rates vary by market, access, season, and minimum delivery charges."
          ],
          formula: [
            "Volume: length × width × thickness ÷ 27, then add the waste allowance.",
            "Material: concrete volume × local ready-mix price.",
            "Labor: slab area × labor and preparation rate."
          ]
        });
      },
      faq: [
        ["How many cubic yards does a 24 × 12 slab need?", "At 4 inches thick, the net volume is about 3.56 cubic yards. With a 10% waste allowance, order roughly 3.9 cubic yards."],
        ["Should I use bagged concrete or ready-mix?", "Bagged concrete is convenient for small pads. Ready-mix is usually more practical once a project reaches a few cubic yards, but delivery minimums can matter."],
        ["Does this include site preparation?", "Only through the labor and preparation rate you enter. Add separate costs for demolition, grading, hauling, engineering, or unusual access."]
      ],
      related: ["deck-cost", "fence-installation-cost", "tile-installation-cost"]
    },
    "deck-cost": {
      name: "Deck cost calculator",
      shortName: "Deck",
      eyebrow: "Outdoor & decks",
      summary: "Build a deck budget from size, material, elevation, railings, and stairs.",
      fields: [
        field("length", "Deck length", { defaultValue: 16, min: 1, step: 0.5, suffix: "ft", group: "Dimensions" }),
        field("width", "Deck width", { defaultValue: 12, min: 1, step: 0.5, suffix: "ft", group: "Dimensions" }),
        field("material", "Decking material", {
          type: "select",
          defaultValue: "pressure-treated",
          group: "Materials",
          options: [
            { value: "pressure-treated", label: "Pressure-treated wood" },
            { value: "cedar", label: "Cedar" },
            { value: "composite", label: "Composite" },
            { value: "hardwood", label: "Hardwood" }
          ]
        }),
        field("elevation", "Elevation", {
          type: "select",
          defaultValue: "ground",
          group: "Materials",
          options: [
            { value: "ground", label: "Ground level" },
            { value: "mid", label: "Moderately elevated" },
            { value: "high", label: "High or difficult access" }
          ]
        }),
        field("railing", "Railing length", { defaultValue: 56, min: 0, suffix: "lf", group: "Features" }),
        field("stairs", "Number of stair steps", { defaultValue: 0, min: 0, suffix: "steps", group: "Features" }),
        field("removal", "Old deck removal", { defaultValue: 0, min: 0, step: 10, suffix: "ft²", group: "Features", span: "full" })
      ],
      calculate(values) {
        const length = Math.max(0, num(values.length));
        const width = Math.max(0, num(values.width));
        const area = length * width;
        const materialMap = {
          "pressure-treated": { board: 9.25, railing: 55, name: "pressure-treated wood" },
          cedar: { board: 15, railing: 78, name: "cedar" },
          composite: { board: 23, railing: 105, name: "composite" },
          hardwood: { board: 31, railing: 125, name: "hardwood" }
        };
        const elevationMap = { ground: 1, mid: 1.08, high: 1.18 };
        const selected = materialMap[values.material] || materialMap["pressure-treated"];
        const elevationFactor = elevationMap[values.elevation] || 1;
        const railingLf = Math.max(0, num(values.railing));
        const stairSteps = Math.max(0, num(values.stairs));
        const removalArea = Math.max(0, num(values.removal));
        const decking = area * selected.board;
        const framing = area * 13;
        const railings = railingLf * selected.railing;
        const stairs = stairSteps * 105;
        const removal = removalArea * 4.5;
        const labor = area * 16 * elevationFactor;
        const subtotal = decking + framing + railings + stairs + removal + labor;
        return result({
          low: subtotal * 0.9,
          high: subtotal * 1.2,
          metrics: [
            { label: "Deck area", value: `${decimal.format(area)} ft²` },
            { label: "Material system", value: selected.name },
            { label: "Railing and stairs", value: money.format(railings + stairs) }
          ],
          assumptions: [
            "Includes an allowance for framing and structural hardware.",
            "Elevation affects both labor productivity and safety requirements.",
            "Engineering, permits, special foundations, lighting, and drainage are not included."
          ],
          formula: [
            "Base cost uses decking, framing, railings, stairs, demolition, and labor.",
            "The elevation multiplier increases labor for more difficult access.",
            "The range adds a regional and site-condition uncertainty margin."
          ]
        });
      },
      faq: [
        ["What is the biggest driver of deck cost?", "Size and material dominate, followed by elevation, railings, stairs, and site access. Composite boards can cost substantially more than pressure-treated lumber."],
        ["Is a 16 × 12 deck a typical project?", "It is about 192 square feet, a common size for family seating and dining. The final design should account for egress, structural loads, and local code."],
        ["Does the estimate include permits?", "No. Add permit fees, drawings, engineering, inspection requirements, and any required site work separately."]
      ],
      related: ["fence-installation-cost", "concrete-slab-cost", "interior-paint-cost"]
    },
    "roof-replacement-cost": {
      name: "Roof replacement cost calculator",
      shortName: "Roof",
      eyebrow: "Roofing & exterior",
      summary: "Turn your roof footprint, pitch, and material into a replacement budget range.",
      fields: [
        field("footprint", "Home footprint", { defaultValue: 1800, min: 100, step: 50, suffix: "ft²", group: "Roof geometry" }),
        field("pitch", "Roof pitch", {
          type: "select",
          defaultValue: "6",
          group: "Roof geometry",
          options: [
            { value: "4", label: "4/12 · low slope" },
            { value: "6", label: "6/12 · moderate" },
            { value: "8", label: "8/12 · steep" },
            { value: "10", label: "10/12 · very steep" },
            { value: "12", label: "12/12 · extreme" }
          ]
        }),
        field("stories", "Number of stories", {
          type: "select",
          defaultValue: "1",
          group: "Roof geometry",
          options: [
            { value: "1", label: "Single story" },
            { value: "2", label: "Two stories" },
            { value: "3", label: "Three or more" }
          ]
        }),
        field("material", "Roofing material", {
          type: "select",
          defaultValue: "asphalt",
          group: "Materials",
          options: [
            { value: "asphalt", label: "Architectural asphalt shingles" },
            { value: "metal", label: "Standing-seam metal" },
            { value: "tile", label: "Clay or concrete tile" },
            { value: "cedar", label: "Cedar shake" }
          ]
        }),
        field("waste", "Waste allowance", { defaultValue: 10, min: 0, max: 30, suffix: "%", group: "Materials" }),
        field("tearoff", "Tear-off / disposal", { defaultValue: 115, min: 0, max: 500, step: 5, suffix: "/square", group: "Pricing" }),
        field("labor", "Installation labor", { defaultValue: 190, min: 0, max: 1000, step: 10, suffix: "/square", group: "Pricing", span: "full" })
      ],
      calculate(values) {
        const footprint = Math.max(0, num(values.footprint));
        const pitchMultiplier = { "4": 1.054, "6": 1.118, "8": 1.202, "10": 1.305, "12": 1.414 }[values.pitch] || 1.118;
        const storyFactor = { "1": 1, "2": 1.08, "3": 1.16 }[values.stories] || 1;
        const materialMap = {
          asphalt: { cost: 165, name: "asphalt shingles" },
          metal: { cost: 525, name: "standing-seam metal" },
          tile: { cost: 650, name: "roof tile" },
          cedar: { cost: 500, name: "cedar shake" }
        };
        const selected = materialMap[values.material] || materialMap.asphalt;
        const waste = clamp(num(values.waste), 0, 30);
        const roofArea = footprint * pitchMultiplier;
        const squares = (roofArea / 100) * (1 + waste / 100);
        const material = squares * selected.cost;
        const tearoff = squares * Math.max(0, num(values.tearoff));
        const labor = squares * Math.max(0, num(values.labor)) * storyFactor;
        const subtotal = material + tearoff + labor;
        return result({
          low: subtotal * 0.9,
          high: subtotal * 1.22,
          metrics: [
            { label: "Roof surface", value: `${Math.round(roofArea).toLocaleString("en-US")} ft²` },
            { label: "Material to buy", value: `${decimal.format(squares)} squares` },
            { label: "Material estimate", value: money.format(material) }
          ],
          assumptions: [
            "One roofing square equals 100 square feet of finished roof surface.",
            "Pitch is used to translate the home footprint into approximate sloped roof area.",
            "Dormers, complex valleys, skylights, decking repairs, permits, and structural work are not included."
          ],
          formula: [
            "Roof area: home footprint × pitch multiplier.",
            "Squares: roof area ÷ 100, plus the waste allowance.",
            "Total: material, tear-off, and story-adjusted labor."
          ]
        });
      },
      faq: [
        ["How much roof area does a 1,800 square-foot home have?", "With a typical 6/12 pitch, the sloped roof area is about 2,012 square feet before extra waste. Complex roof shapes may require a takeoff from drawings."],
        ["How much extra shingle should I order?", "A 10% waste allowance is a common planning assumption. Complex hips, valleys, and dormers may need more."],
        ["Does roof pitch affect labor?", "Yes. Steeper roofs are slower and may require additional fall protection. Story count can also increase loading and setup costs."]
      ],
      related: ["interior-paint-cost", "deck-cost", "concrete-slab-cost"]
    },
    "interior-paint-cost": {
      name: "Interior painting cost calculator",
      shortName: "Paint",
      eyebrow: "Interior & finishing",
      summary: "Estimate paint quantity, supplies, and professional labor for one room.",
      fields: [
        field("length", "Room length", { defaultValue: 14, min: 1, step: 0.5, suffix: "ft", group: "Room size" }),
        field("width", "Room width", { defaultValue: 12, min: 1, step: 0.5, suffix: "ft", group: "Room size" }),
        field("height", "Wall height", { defaultValue: 9, min: 6, max: 20, step: 0.5, suffix: "ft", group: "Room size" }),
        field("coats", "Number of coats", { defaultValue: 2, min: 1, max: 4, suffix: "coats", group: "Painting scope" }),
        field("doors", "Doors to paint", { defaultValue: 2, min: 0, suffix: "doors", group: "Painting scope" }),
        field("windows", "Windows to trim", { defaultValue: 2, min: 0, suffix: "windows", group: "Painting scope" }),
        field("paintCost", "Paint price", { defaultValue: 48, min: 10, max: 200, suffix: "/gal", group: "Pricing" }),
        field("coverage", "Coverage per gallon", { defaultValue: 350, min: 100, max: 600, step: 10, suffix: "ft²", group: "Pricing" }),
        field("labor", "Painting labor", { defaultValue: 2.25, min: 0, max: 15, step: 0.25, suffix: "/ft²", group: "Pricing", span: "full" })
      ],
      calculate(values) {
        const length = Math.max(0, num(values.length));
        const width = Math.max(0, num(values.width));
        const height = clamp(num(values.height), 6, 20);
        const perimeter = 2 * (length + width);
        const doors = Math.max(0, num(values.doors));
        const windows = Math.max(0, num(values.windows));
        const grossWallArea = perimeter * height;
        const deductions = doors * 20 + windows * 15;
        const paintableWallArea = Math.max(0, grossWallArea - deductions);
        const trimArea = doors * 20 * 2 + windows * 15;
        const totalPaintedArea = paintableWallArea + trimArea * 0.5;
        const coats = clamp(num(values.coats), 1, 4);
        const coverage = Math.max(100, num(values.coverage));
        const gallons = Math.ceil((totalPaintedArea * coats) / coverage);
        const paint = gallons * Math.max(0, num(values.paintCost));
        const supplies = paint * 0.14 + 35;
        const labor = totalPaintedArea * Math.max(0, num(values.labor));
        const subtotal = paint + supplies + labor;
        return result({
          low: subtotal * 0.9,
          high: subtotal * 1.25,
          metrics: [
            { label: "Wall area", value: `${Math.round(paintableWallArea).toLocaleString("en-US")} ft²` },
            { label: "Paint quantity", value: `${gallons} gallon${gallons === 1 ? "" : "s"}` },
            { label: "Paint estimate", value: money.format(paint) }
          ],
          assumptions: [
            "Walls and basic trim only; ceilings, major repairs, wallpaper removal, and color changes over dark finishes are excluded.",
            "Assumes average room conditions and typical doors and windows.",
            "Paint quantity should be checked against the exact product label and primer requirement."
          ],
          formula: [
            "Wall area: room perimeter × wall height, less standard openings.",
            "Paint: painted area × coats ÷ product coverage, rounded up to whole gallons.",
            "Labor: painted area × the entered square-foot labor rate."
          ]
        });
      },
      faq: [
        ["How much paint does a 14 × 12 room need?", "The walls are about 468 square feet before openings. Two coats over roughly 430 paintable square feet usually needs about 3 gallons at 350 square feet per gallon."],
        ["Should I estimate one or two coats?", "Two coats is a common planning assumption for an even finish, especially when changing color. Follow the coating manufacturer's directions."],
        ["Does this include ceilings?", "No. Add the ceiling area separately and verify whether it uses a different product and labor rate."]
      ],
      related: ["tile-installation-cost", "concrete-slab-cost", "deck-cost"]
    },
    "fence-installation-cost": {
      name: "Fence installation cost calculator",
      shortName: "Fence",
      eyebrow: "Outdoor & property",
      summary: "Price a fence by length, style, gates, removal, and installation labor.",
      fields: [
        field("length", "Fence length", { defaultValue: 100, min: 1, suffix: "lf", group: "Fence layout" }),
        field("height", "Fence height", {
          type: "select",
          defaultValue: "6",
          group: "Fence layout",
          options: [
            { value: "4", label: "4 ft" },
            { value: "6", label: "6 ft" },
            { value: "8", label: "8 ft" }
          ]
        }),
        field("material", "Fence material", {
          type: "select",
          defaultValue: "cedar",
          group: "Materials",
          options: [
            { value: "pine", label: "Pressure-treated pine" },
            { value: "cedar", label: "Western red cedar" },
            { value: "vinyl", label: "Vinyl privacy fence" },
            { value: "composite", label: "Composite privacy fence" },
            { value: "chainlink", label: "Chain-link" }
          ]
        }),
        field("gates", "Walk-through gates", { defaultValue: 1, min: 0, max: 10, suffix: "gates", group: "Layout" }),
        field("removal", "Old fence removal", { defaultValue: 0, min: 0, step: 10, suffix: "lf", group: "Layout" }),
        field("labor", "Installation labor", { defaultValue: 18, min: 0, max: 80, suffix: "/lf", group: "Pricing", span: "full" })
      ],
      calculate(values) {
        const length = Math.max(0, num(values.length));
        const heightFactor = { "4": 0.82, "6": 1, "8": 1.24 }[values.height] || 1;
        const materialMap = {
          pine: { cost: 24, name: "pressure-treated pine" },
          cedar: { cost: 38, name: "cedar" },
          vinyl: { cost: 48, name: "vinyl" },
          composite: { cost: 61, name: "composite" },
          chainlink: { cost: 19, name: "chain-link" }
        };
        const selected = materialMap[values.material] || materialMap.cedar;
        const gates = Math.max(0, num(values.gates));
        const removalLength = Math.max(0, num(values.removal));
        const material = length * selected.cost * heightFactor;
        const gateCost = gates * (selected.name === "chain-link" ? 190 : 315);
        const removal = removalLength * 4.25;
        const labor = length * Math.max(0, num(values.labor)) * heightFactor;
        const subtotal = material + gateCost + removal + labor;
        return result({
          low: subtotal * 0.9,
          high: subtotal * 1.22,
          metrics: [
            { label: "Fence style", value: selected.name },
            { label: "Material estimate", value: money.format(material) },
            { label: "Gates included", value: `${gates}` }
          ],
          assumptions: [
            "Assumes ordinary soil, reasonable access, and the stated fence length.",
            "Rock, roots, property-line surveys, permits, gates, and slopes may change the project materially.",
            "Height restrictions and material requirements vary by jurisdiction."
          ],
          formula: [
            "Material: fence length × material cost × height factor.",
            "Features: gate allowance plus old-fence removal.",
            "Total: material, features, and installation labor with a planning range."
          ]
        });
      },
      faq: [
        ["How much material does a 100-foot privacy fence need?", "The exact count depends on post spacing, board width, overlap, and gate locations. This calculator starts with a per-linear-foot installed material allowance."],
        ["What adds the most uncertainty?", "Site conditions such as rock, slopes, access, and old concrete footings can sharply increase labor."],
        ["Do I need a survey before installing a fence?", "Often yes. Confirm property lines and local requirements before construction so you do not accidentally build on a neighbor's land."]
      ],
      related: ["deck-cost", "concrete-slab-cost", "interior-paint-cost"]
    },
    "tile-installation-cost": {
      name: "Tile installation cost calculator",
      shortName: "Tile",
      eyebrow: "Interior & finishing",
      summary: "Estimate tile, setting materials, trim, waste, and installation labor.",
      fields: [
        field("area", "Tiled floor area", { defaultValue: 220, min: 1, step: 5, suffix: "ft²", group: "Project size" }),
        field("tileCost", "Tile price", { defaultValue: 4.5, min: 0.5, max: 50, step: 0.25, suffix: "/ft²", group: "Materials" }),
        field("waste", "Cutting waste", { defaultValue: 12, min: 0, max: 35, suffix: "%", group: "Materials" }),
        field("underlayment", "Underlayment", { defaultValue: 1.4, min: 0, max: 12, step: 0.1, suffix: "/ft²", group: "Materials" }),
        field("setting", "Thin-set and grout", { defaultValue: 1.15, min: 0, max: 12, step: 0.05, suffix: "/ft²", group: "Materials" }),
        field("trim", "Trim and transition length", { defaultValue: 60, min: 0, suffix: "lf", group: "Materials" }),
        field("labor", "Tile labor", { defaultValue: 8.5, min: 0, max: 40, step: 0.25, suffix: "/ft²", group: "Pricing", span: "full" })
      ],
      calculate(values) {
        const area = Math.max(0, num(values.area));
        const waste = clamp(num(values.waste), 0, 35);
        const purchaseArea = area * (1 + waste / 100);
        const tile = purchaseArea * Math.max(0, num(values.tileCost));
        const underlayment = area * Math.max(0, num(values.underlayment));
        const setting = area * Math.max(0, num(values.setting));
        const trim = Math.max(0, num(values.trim)) * 9;
        const labor = area * Math.max(0, num(values.labor));
        const subtotal = tile + underlayment + setting + trim + labor;
        return result({
          low: subtotal * 0.9,
          high: subtotal * 1.24,
          metrics: [
            { label: "Tile to purchase", value: `${Math.ceil(purchaseArea)} ft²` },
            { label: "Tile estimate", value: money.format(tile) },
            { label: "Materials and labor", value: money.format(subtotal) }
          ],
          assumptions: [
            "Assumes an ordinary floor with standard tile size and a sound, ready substrate.",
            "Pattern, large-format tile, mosaics, waterproofing, radiant heat, demolition, and leveling may change costs.",
            "Always verify pattern-specific waste and manufacturer installation requirements."
          ],
          formula: [
            "Tile purchase: floor area × the waste factor.",
            "Materials: tile, underlayment, setting materials, and trim.",
            "Total: materials plus floor area × the entered labor rate."
          ]
        });
      },
      faq: [
        ["How much tile waste should I add?", "Straight layouts may use about 10%, while diagonal or complex rooms often need 15% or more. Some patterns require a larger margin."],
        ["Does this include tile removal?", "No. Demolition, substrate repair, waterproofing, and moving furniture are separate scope items."],
        ["Can I install tile over existing tile?", "Sometimes, but the existing floor and assembly must be suitable. Follow the setting-material manufacturer and local building guidance."]
      ],
      related: ["interior-paint-cost", "concrete-slab-cost", "deck-cost"]
    }
  };

  window.PPL_CALCULATORS = calculators;
})();
