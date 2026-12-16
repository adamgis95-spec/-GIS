"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.itinerary = itinerary;
const profiles = require('./profiles');
function itinerary(a, b) {
    const { forward, data } = profiles.get(a,b);
    const orient = (values) => forward ? values :
        [...values].reverse().map(([lo, hi, name]) => [1 - hi, 1 - lo, name]);
    const provinces = orient(data.provinces);
    const cities = orient(data.cities);
    const unique = (list) => [...new Set(list.map(s => s[2]))];
    const heights = forward ? data.heights : [...data.heights].reverse();
    const rivers = data.rivers.map(r => {
        const positions = forward ? r.positions : [...r.positions].reverse().map(x => 1 - x);
        return { name: r.name.split('(')[0], full: r.name, positions, at: positions[0] };
    }).sort((x, y) => x.at - y.at);
    const regionAt = (values, t) => { var _a; return (_a = values.find(([lo, hi]) => lo <= t && t <= hi)) === null || _a === void 0 ? void 0 : _a[2]; };
    function place(t) {
        if (t === .5 && data.midpoint.length)
            return data.midpoint.join(' · ');
        return [...new Set([regionAt(provinces, t), regionAt(cities, t)].filter(Boolean))].join(' · ') || '暂无匹配地名';
    }
    // A first intersection may be shorter than the DEM spacing. Find a real
    // sample inside this city, even if the arc leaves and re-enters it.
    function townSample(name) {
        const n = heights.length - 1;
        for (const [lo, hi, city] of cities) {
            if (city !== name)
                continue;
            for (let i = Math.ceil(lo * n); i <= hi * n; i++) {
                if (heights[i] !== null && regionAt(cities, i / n) === name)
                    return i / n;
            }
        }
        return null;
    }
    const valid = heights.filter(v => v !== null);
    const peak = Math.max(...valid);
    const index = forward ? heights.indexOf(peak) : heights.lastIndexOf(peak);
    return { place, townSample, heights, peak, index, low: Math.min(...valid), rivers, cities, provinces, overview:!!data.overview,
        areas: unique(provinces), towns: unique(cities), midpoint: data.midpoint };
}
