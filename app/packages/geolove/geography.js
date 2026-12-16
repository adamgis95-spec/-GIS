"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cities = void 0;
exports.route = route;
exports.shanghaiDate = shanghaiDate;
exports.clock = clock;
exports.commonDay = commonDay;
exports.sunlight = sunlight;
exports.sunsetText = sunsetText;
exports.heading = heading;
exports.yearAhead = yearAhead;
exports.moonTonight = moonTonight;
const SunCalc = require('./suncalc');
const cities = require('./cities');
exports.cities = cities;
const deg = Math.PI / 180;
const radius = 6371.0088;
function route(a, b) {
    if (a.id === b.id)
        throw new Error('请选择两座不同的城市');
    const lat1 = a.lat * deg, lat2 = b.lat * deg;
    const dLon = (b.lon - a.lon) * deg;
    const h = Math.sin((lat2 - lat1) / 2) ** 2 +
        Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    const angle = 2 * Math.asin(Math.sqrt(h));
    const distance = radius * angle;
    // Spherical linear interpolation on the shorter great-circle arc.
    function point(fraction) {
        const u = Math.sin((1 - fraction) * angle) / Math.sin(angle);
        const v = Math.sin(fraction * angle) / Math.sin(angle);
        const x = u * Math.cos(lat1) + v * Math.cos(lat2) * Math.cos(dLon);
        const y = v * Math.cos(lat2) * Math.sin(dLon);
        const z = u * Math.sin(lat1) + v * Math.sin(lat2);
        return { lon: a.lon + Math.atan2(y, x) / deg, lat: Math.atan2(z, Math.hypot(x, y)) / deg };
    }
    return { distance, point, midpoint: point(0.5) };
}
// All four cities use UTC+8. Avoid depending on Intl or the phone timezone.
function shanghaiDate(now = new Date()) {
    return new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10);
}
const minute = 60000;
function clock(ms) {
    return new Date(Math.round(ms / minute) * minute + 8 * 3600000).toISOString().slice(11, 16);
}
function commonDay(a, b) {
    const start = Math.max(a.rise, b.rise);
    const end = Math.min(a.set, b.set);
    const minutes = Math.max(0, Math.round((end - start) / minute));
    const gap = Math.round(a.set / minute) - Math.round(b.set / minute);
    return { start, end, minutes, gap, a, b };
}
function sunlight(a, b, date) {
    const noon = new Date(date + 'T12:00:00+08:00');
    const day = (city) => {
        const t = SunCalc.getTimes(noon, city.lat, city.lon);
        return { rise: t.sunrise.valueOf(), set: t.sunset.valueOf() };
    };
    const result = commonDay(day(a), day(b));
    return Number.isFinite(result.minutes) ? result : null;
}
function sunsetText(gap) {
    if (!gap)
        return '今天，我们可以一起看天黑。';
    return gap > 0 ? `你那边日落时，我这里还有 ${gap} 分钟日光。` :
        `我这边日落时，你那里还有 ${-gap} 分钟日光。`;
}
// Bearing at departure, measured clockwise from true north.
function heading(a, b) {
    const d = (b.lon - a.lon) * deg;
    const y = Math.sin(d) * Math.cos(b.lat * deg);
    const x = Math.cos(a.lat * deg) * Math.sin(b.lat * deg) - Math.sin(a.lat * deg) * Math.cos(b.lat * deg) * Math.cos(d);
    const angle = (Math.atan2(y, x) / deg + 360) % 360;
    const axis = Math.round(angle / 90);
    const offset = Math.round((angle - 90 * axis) * 10) / 10;
    const principal = ['北', '东', '南', '西', '北'][axis];
    const secondary = ['北', '东', '南', '西'][(axis + (offset > 0 ? 1 : 3)) % 4];
    const text = offset ? principal + '偏' + secondary + ' ' + Math.abs(offset) + '°' : '正' + principal;
    return { angle, text };
}
const dayMs = 86400000;
const advance = (date, n) => new Date(Date.parse(date) + n * dayMs).toISOString().slice(0, 10);
function yearAhead(a, b, date) {
    const days = Array.from({ length: 365 }, (_, i) => {
        const key = advance(date, i + 1);
        const day = sunlight(a, b, key);
        return day && Object.assign(Object.assign({}, day), { date: key, after: i + 1 });
    }).filter(d => d !== null);
    if (!days.length)
        return null;
    const closest = days.reduce((best, d) => Math.abs(best.gap) <= Math.abs(d.gap) ? best : d);
    const longest = days.reduce((best, d) => best.minutes >= d.minutes ? best : d);
    return { closest, longest, durations: days.map(d => d.minutes) };
}
function moonTonight(a, b, date) {
    const time = Date.parse(date + 'T20:00:00+08:00');
    const illumination = (ms) => SunCalc.getMoonIllumination(new Date(ms));
    const { phase, fraction } = illumination(time);
    const waxing = phase < .5;
    const name = fraction < .01 ? '新月前后' : fraction > .99 ? '满月前后' :
        Math.abs(fraction - .5) < .035 ? (waxing ? '上弦月前后' : '下弦月前后') :
            fraction < .5 ? (waxing ? '蛾眉月' : '残月') : (waxing ? '盈凸月' : '亏凸月');
    // Refine the next crossing from the waxing to the waning half.
    let full = '';
    let last = phase;
    for (let i = 1; i <= 32; i++) {
        let hi = time + i * dayMs;
        const current = illumination(hi).phase;
        if (last < 0.5 && current >= 0.5) {
            let lo = hi - dayMs;
            while (hi - lo > 1000) {
                const mid = (lo + hi) / 2;
                if (illumination(mid).phase < .5)
                    lo = mid;
                else
                    hi = mid;
            }
            full = shanghaiDate(new Date(hi));
            break;
        }
        last = current;
    }
    // Restrict the window to the evening after both sunsets and before midnight.
    const day = sunlight(a, b, date);
    const stop = Date.parse(advance(date, 1) + 'T00:00:00+08:00');
    const windows = [];
    if (day) {
        const start = Math.ceil(Math.max(day.a.set, day.b.set) / minute) * minute;
        for (let t = start; t < stop; t += minute) {
            if (![a, b].every(c => SunCalc.getMoonPosition(new Date(t), c.lat, c.lon).altitude > 0))
                continue;
            const previous = windows[windows.length - 1];
            if (previous && previous[1] === t)
                previous[1] += minute;
            else
                windows.push([t, t + minute]);
        }
    }
    const visible = windows.map(([start, end]) => clock(start) + ' — ' + (end === stop ? '24:00' : clock(end))).join('、');
    return { name, phase, fraction, full, visible };
}
