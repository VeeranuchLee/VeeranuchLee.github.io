(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ColorLabMixNaming = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var ANCHORS = {
    red: "red",
    yellow: "yellow",
    blue: "blue",
    "red+yellow": "orange",
    "yellow+blue": "green",
    "red+blue": "purple",
    "red+yellow+blue": "brown",
  };

  // Keep the established family rule: one paint uses its own family; two paints use their
  // secondary family plus a 75%-dominant primary; three paints use brown/grey.
  function mixFamilies(drops) {
    if (drops.white || drops.black) {
      return ["red", "orange", "yellow", "green", "blue", "purple", "pink", "brown", "white", "grey", "black"];
    }
    var total = drops.red + drops.yellow + drops.blue;
    var used = ["red", "yellow", "blue"].filter(function (c) { return drops[c] > 0; });
    if (used.length === 1) return [used[0]];
    if (used.length === 3) return ["brown", "grey"];
    var pair = used.join("+");
    var mix = { "red+yellow": "orange", "yellow+blue": "green", "red+blue": "purple" }[pair];
    var out = [mix];
    used.forEach(function (c) { if (drops[c] / total >= 0.75) out.push(c); });
    return out;
  }

  function equalPartsAnchor(drops) {
    if (drops.white || drops.black) {
      if (drops.white > 0 && !drops.red && !drops.yellow && !drops.blue && !drops.black) return "white";
      if (drops.black > 0 && !drops.red && !drops.yellow && !drops.blue && !drops.white) return "black";
      return null;
    }
    var used = ["red", "yellow", "blue"].filter(function (c) { return drops[c] > 0; });
    if (!used.length) return null;
    var amount = drops[used[0]];
    if (!used.every(function (c) { return drops[c] === amount; })) return null;
    return ANCHORS[used.join("+")] || null;
  }

  function distance(left, right) {
    return Math.hypot.apply(null, left.map(function (value, index) { return value - right[index]; }));
  }

  function nameMix(drops, oklab, colors, targets, nearestName) {
    var anchor = equalPartsAnchor(drops);
    if (anchor) return colors.find(function (color) { return color.displayName === anchor; }) || null;
    var allowed = mixFamilies(drops);
    var exactTarget = targets.find(function (target) {
      return ["red", "yellow", "blue", "white", "black"].every(function (paint) {
        return (target.provenRecipe[paint] || 0) === (drops[paint] || 0);
      });
    });
    if (exactTarget) return colors.find(function (color) { return color.slug === exactTarget.slug; }) || null;
    var reached = targets.filter(function (target) {
      return allowed.indexOf(target.family) >= 0 && distance(oklab, target.centreOklab) <= target.toleranceOklab;
    }).sort(function (left, right) {
      return distance(oklab, left.centreOklab) - distance(oklab, right.centreOklab);
    })[0];
    if (reached) return colors.find(function (color) { return color.slug === reached.slug; }) || null;
    var pool = colors.filter(function (color) {
      return color.mixName === true && allowed.indexOf(color.familyId) >= 0;
    });
    var nearest = nearestName(oklab, pool);
    return nearest ? nearest.color : null;
  }

  function recipeKey(drops) {
    var counts = ["red", "yellow", "blue", "white", "black"].map(function (paint) {
      return drops[paint] || 0;
    });
    // A scaled recipe makes the same paint. Give all multiples the same name.
    var divisor = counts.reduce(function (a, b) {
      while (b) {
        var remainder = a % b;
        a = b;
        b = remainder;
      }
      return a;
    }, 0);
    return divisor ? counts.map(function (count) { return count / divisor; }).join("-") : "";
  }

  var EXPLORE_RADIUS = 0.095;

  function matchExploreMix(mix, recipeSlugs, colorsBySlug, nearestName, srgbToOklab) {
    var lab = srgbToOklab(mix.srgb);
    var assigned = colorsBySlug.get(recipeSlugs[recipeKey(mix.drops)]);
    if (assigned) {
      return {
        color: assigned,
        hex: distance(lab, assigned.oklabCentroid) > EXPLORE_RADIUS
          ? assigned.colorHex || assigned.srgbCentroidHex
          : mix.hex,
      };
    }
    var nearest = nearestName(lab, Array.from(colorsBySlug.values()));
    return {
      color: nearest && nearest.distance <= EXPLORE_RADIUS ? nearest.color : null,
      hex: mix.hex,
    };
  }

  function isNewDiscovery(discoveredIds, targetId) {
    return !discoveredIds.has(targetId);
  }

  function parseFoundColours(serialized) {
    try {
      var saved = JSON.parse(serialized || "[]");
      if (!Array.isArray(saved)) return [];
      var seen = new Set();
      return saved.filter(function (colour) {
        if (!colour || typeof colour.slug !== "string" || typeof colour.displayName !== "string" ||
            !/^#[0-9A-Fa-f]{6}$/.test(colour.colorHex || "") || seen.has(colour.slug)) return false;
        seen.add(colour.slug);
        return true;
      }).map(function (colour) {
        return { slug: colour.slug, displayName: colour.displayName, colorHex: colour.colorHex };
      });
    } catch (error) { return []; }
  }

  function migrateFoundColours(found, targetIds, targets, colorsBySlug) {
    var migrated = found;
    targets.forEach(function (target) {
      if (!targetIds.has(target.id) || !colorsBySlug.has(target.slug)) return;
      var color = colorsBySlug.get(target.slug);
      migrated = addFoundColour(migrated, {
        slug: color.slug,
        displayName: color.displayName,
        colorHex: target.provenResultHex,
      }).colours;
    });
    // Legacy target finds belong after the existing newest-first shelf.
    return migrated === found ? found : found.concat(migrated.slice(0, migrated.length - found.length));
  }

  function remainingExploreColours(colorsBySlug, foundSlugs) {
    var remaining = colorsBySlug.size;
    foundSlugs.forEach(function (slug) {
      if (colorsBySlug.has(slug)) remaining -= 1;
    });
    return remaining;
  }

  function addFoundColour(foundColours, colour) {
    if (!colour || foundColours.some(function (found) { return found.slug === colour.slug; })) {
      return { colours: foundColours, added: false };
    }
    return {
      colours: [{ slug: colour.slug, displayName: colour.displayName, colorHex: colour.colorHex }].concat(foundColours),
      added: true,
    };
  }

  return {
    exploreRadius: EXPLORE_RADIUS,
    recipeKey: recipeKey,
    matchExploreMix: matchExploreMix,
    mixFamilies: mixFamilies,
    equalPartsAnchor: equalPartsAnchor,
    nameMix: nameMix,
    isNewDiscovery: isNewDiscovery,
    parseFoundColours: parseFoundColours,
    addFoundColour: addFoundColour,
    migrateFoundColours: migrateFoundColours,
    remainingExploreColours: remainingExploreColours,
  };
});
