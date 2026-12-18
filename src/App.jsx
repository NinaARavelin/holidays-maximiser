import { useState, useMemo, useEffect } from 'react';
import {
  Sparkles,
  PoundSterling,
  Plus,
  Trash2,
  Check,
  Plane,
  Heart,
  CalendarDays,
  ArrowRight,
  Sliders,
  MapPin,
  TrendingUp,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  Minus,
  FileText,
  X
} from 'lucide-react';
import { PUBLIC_HOLIDAYS } from './bankHolidays';
import { DESTINATIONS, destinationById } from './holidays';
import { downloadHolidayReport } from './report';

// --- DATE UTILITIES (UTC-SAFE) ---
function parseDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatDate(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(dateStr, days) {
  const d = parseDate(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return formatDate(d);
}

function formatReadableDate(dateStr) {
  const d = parseDate(dateStr);
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

function formatRange(startStr, endStr) {
  const s = parseDate(startStr);
  const e = parseDate(endStr);
  const sameMonth = s.getUTCMonth() === e.getUTCMonth();
  if (startStr === endStr) return formatReadableDate(startStr);
  if (sameMonth) {
    return `${s.getUTCDate()}–${e.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    })}`;
  }
  return `${formatReadableDate(startStr)} – ${formatReadableDate(endStr)}`;
}

function getAllDaysInYear(year) {
  const days = [];
  let curr = `${year}-01-01`;
  const end = `${year}-12-31`;
  while (curr <= end) {
    days.push(curr);
    curr = addDays(curr, 1);
  }
  return days;
}

function getLastFridaysOfMonth(year) {
  const fridays = [];
  for (let m = 0; m < 12; m++) {
    const lastDay = new Date(Date.UTC(year, m + 1, 0));
    const dayOfWeek = lastDay.getUTCDay();
    const diff = (dayOfWeek + 2) % 7; // days back to Friday (5)
    lastDay.setUTCDate(lastDay.getUTCDate() - diff);
    fridays.push(formatDate(lastDay));
  }
  return fridays;
}


function getFirstFridaysOfMonth(year) {
  const fridays = [];
  for (let m = 0; m < 12; m++) {
    const firstDay = new Date(Date.UTC(year, m, 1));
    const dayOfWeek = firstDay.getUTCDay();
    const diff = (5 - dayOfWeek + 7) % 7;
    firstDay.setUTCDate(firstDay.getUTCDate() + diff);
    fridays.push(formatDate(firstDay));
  }
  return fridays;
}

// --- MAIN APPLICATION ---
// Days off (including weekends) that count as a short or long break.
const SHORT_TRIP_RANGE = [3, 5];
const LONG_TRIP_OPTIONS = [
  { days: 9, label: '9+ days (about a week)' },
  { days: 12, label: '12+ days' },
  { days: 16, label: '16+ days (about two weeks)' },
];

const DEFAULT_TRIPS = [
  {
    id: 'trip-friend-a-wedding',
    title: "Friend A's wedding",
    startDate: '2027-02-26',
    endDate: '2027-03-02',
    category: 'wedding',
    tripType: 'short',
    destination: 'PL',
    isSuggested: false,
  },
  {
    id: 'trip-girls-trip',
    title: 'Girls trip',
    startDate: '2027-03-11',
    endDate: '2027-03-14',
    category: 'wedding',
    tripType: 'short',
    destination: 'MA',
    isSuggested: false,
  },
  {
    id: 'trip-cousin-wedding',
    title: "Cousin's wedding",
    startDate: '2027-05-28',
    endDate: '2027-06-01',
    category: 'wedding',
    tripType: 'short',
    destination: 'ES',
    isSuggested: false,
  },
  {
    id: 'trip-friend-b-wedding',
    title: "Friend B's wedding",
    startDate: '2027-06-08',
    endDate: '2027-06-15',
    category: 'wedding',
    tripType: 'short',
    destination: 'FR-COR',
    isSuggested: false,
  },
  {
    id: 'trip-hen-do',
    title: "Friend C's hen do",
    startDate: '2027-07-08',
    endDate: '2027-07-11',
    category: 'wedding',
    tripType: 'short',
    destination: 'PL',
    isSuggested: false,
  },
  {
    id: 'trip-friend-d-wedding',
    title: "Friend D's wedding",
    startDate: '2027-09-10',
    endDate: '2027-09-12',
    category: 'wedding',
    tripType: 'short',
    destination: 'PL',
    isSuggested: false,
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('setup'); // 'setup' | 'optimise' | 'budget'

  // Setup State
  const [year, setYear] = useState(2027);
  const [country, setCountry] = useState('UK_EW');
  const [allowance, setAllowance] = useState(25);

  // Company Perks State
  const [lastFridayOff, setLastFridayOff] = useState(true);
  const [firstFridayOff, setFirstFridayOff] = useState(false);
  const [birthdayOff, setBirthdayOff] = useState(false);
  const [birthdayDate, setBirthdayDate] = useState('2027-07-15');
  const [christmasClosure, setChristmasClosure] = useState(false);
  const [cultureDay, setCultureDay] = useState(false);
  const [cultureDate, setCultureDate] = useState('');
  const [yearsAtCompany, setYearsAtCompany] = useState(0);
  const [extraDaysPerYear, setExtraDaysPerYear] = useState(1);
  const [carryOverDays, setCarryOverDays] = useState(0);

  const [plannedTrips, setPlannedTrips] = useState(DEFAULT_TRIPS);

  // New Trip Form State
  const [newTitle, setNewTitle] = useState('');
  const [newStart, setNewStart] = useState('2027-06-07');
  const [newEnd, setNewEnd] = useState('2027-06-21');
  // Until the user picks the other date, it follows two weeks away.
  const [datesTouched, setDatesTouched] = useState({ start: false, end: false });
  const [newCategory, setNewCategory] = useState('holiday');
  const [newTripType, setNewTripType] = useState('short');
  const [newDestination, setNewDestination] = useState('FR');
  const [dismissedSuggestions, setDismissedSuggestions] = useState([]);
  const [dayMenu, setDayMenu] = useState(null);
  const [suggestExtensions, setSuggestExtensions] = useState(true);

  // Trip mix planner State
  const [shortTripCount, setShortTripCount] = useState(2);
  const [longTripCount, setLongTripCount] = useState(2);
  const [longTripDays, setLongTripDays] = useState(9);
  const [bridgesOpen, setBridgesOpen] = useState(false);

  // Budget State
  const [selectedTier, setSelectedTier] = useState('comfort'); // 'cheap' | 'comfort' | 'luxury'
  const [travellers, setTravellers] = useState(1);
  // Prices typed in from a real quote. Missing fields keep the suggestion.
  const [budgetQuotes, setBudgetQuotes] = useState({});
  const [includeFood, setIncludeFood] = useState(false);

  const countryConfig = PUBLIC_HOLIDAYS[country];
  const currency = countryConfig.currency;

  const tripsThisYear = useMemo(
    () => plannedTrips.filter((trip) => trip.startDate.startsWith(`${year}-`)),
    [plannedTrips, year]
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  // --- BUILD YEAR CALENDAR MAP ---
  const calendarData = useMemo(() => {
    const nextYear = year + 1;
    const januaryEdge = `${nextYear}-01-07`;
    const allDays = [
      ...getAllDaysInYear(year),
      ...['01', '02', '03', '04', '05', '06', '07'].map(
        (d) => `${nextYear}-01-${d}`
      ),
    ];
    const bankHols = new Map(
      [
        ...(countryConfig.holidays[year] || []),
        ...(countryConfig.holidays[nextYear] || []),
      ]
        .filter((h) => h.date <= januaryEdge)
        .map((h) => [h.date, h.name])
    );

    const perkMap = new Map();
    if (lastFridayOff) {
      getLastFridaysOfMonth(year).forEach((d) =>
        perkMap.set(d, 'Company Perk: Wellbeing day')
      );
    }
    if (firstFridayOff) {
      getFirstFridaysOfMonth(year).forEach((d) =>
        perkMap.set(d, 'Company Perk: First Friday Off')
      );
    }
    if (birthdayOff && birthdayDate) {
      const [, m, d] = birthdayDate.split('-');
      const bDayThisYear = `${year}-${m}-${d}`;
      perkMap.set(bDayThisYear, 'Company Perk: Birthday Leave');
    }
    if (christmasClosure) {
      [`${year}-12-29`, `${year}-12-30`, `${year}-12-31`].forEach((d) =>
        perkMap.set(d, 'Company Christmas Closure')
      );
    }
    if (cultureDay && cultureDate) {
      const [, m, d] = cultureDate.split('-');
      perkMap.set(`${year}-${m}-${d}`, 'Company Perk: Culture Day');
    }
    if (firstFridayOff) {
      const firstJanFriday = getFirstFridaysOfMonth(nextYear)[0];
      if (firstJanFriday <= januaryEdge) {
        perkMap.set(firstJanFriday, 'Company Perk: First Friday Off');
      }
    }
    if (lastFridayOff) {
      const lastJanFriday = getLastFridaysOfMonth(nextYear)[0];
      if (lastJanFriday <= januaryEdge) {
        perkMap.set(lastJanFriday, 'Company Perk: Wellbeing day');
      }
    }

    // Holidays use leave. Home engagements block those dates without using leave.
    const plannedMap = new Map();
    const engagedMap = new Map();
    tripsThisYear.forEach((trip) => {
      const target = trip.category === 'engagement' ? engagedMap : plannedMap;
      let curr = trip.startDate;
      while (curr <= trip.endDate) {
        if (curr.startsWith(`${year}-`) || curr <= januaryEdge) {
          target.set(curr, trip);
        }
        curr = addDays(curr, 1);
      }
    });

    // Unfixed culture day: one company day inside a booked holiday, so that
    // weekday is not taken from the leave allowance.
    let placedCulture = null;
    if (cultureDay && !cultureDate) {
      for (const dateStr of allDays) {
        const dow = parseDate(dateStr).getUTCDay();
        const isWeekend = dow === 0 || dow === 6;
        if (isWeekend || bankHols.has(dateStr) || perkMap.has(dateStr)) continue;
        if (!plannedMap.has(dateStr)) continue;
        perkMap.set(dateStr, 'Company Perk: Culture Day');
        placedCulture = dateStr;
        break;
      }
    }

    const dayDetails = allDays.map((dateStr) => {
      const d = parseDate(dateStr);
      const dow = d.getUTCDay(); // 0 Sun, 6 Sat
      const isWeekend = dow === 0 || dow === 6;
      const bankHolidayName = bankHols.get(dateStr) || null;
      const perkName = perkMap.get(dateStr) || null;
      const plannedTrip = plannedMap.get(dateStr) || null;
      const engagement = engagedMap.get(dateStr) || null;

      const fixedAtHome =
        Boolean(engagement) || plannedTrip?.tripType === 'home';

      let status = 'work';
      if (engagement) status = 'engaged';
      else if (bankHolidayName) status = 'bank';
      else if (perkName) status = 'perk';
      else if (isWeekend) status = 'weekend';
      else if (plannedTrip) status = 'planned';

      return {
        date: dateStr,
        dow,
        isWeekend,
        bankHolidayName,
        perkName,
        plannedTrip,
        engagement,
        fixedAtHome,
        status,
      };
    });

    return {
      dayDetails,
      dayMap: new Map(dayDetails.map((item) => [item.date, item])),
      bankHols,
      perkMap,
      plannedMap,
      engagedMap,
      placedCulture,
    };
  }, [
    year,
    country,
    lastFridayOff,
    firstFridayOff,
    birthdayOff,
    birthdayDate,
    christmasClosure,
    cultureDay,
    cultureDate,
    tripsThisYear,
  ]);

  // --- LEAVE USAGE METRICS ---
  const metrics = useMemo(() => {
    let usedDays = 0;
    let bankDaysCount = 0;
    let perkDaysCount = 0;

    calendarData.dayDetails.forEach((day) => {
      if (day.status === 'planned') usedDays += 1;
      if (day.status === 'bank') bankDaysCount += 1;
      if (day.status === 'perk') perkDaysCount += 1;
    });

    const tenureDays = yearsAtCompany * extraDaysPerYear;
    const totalAllowance = allowance + tenureDays + carryOverDays;
    const remainingDays = Math.max(0, totalAllowance - usedDays);
    const overBudgetDays = Math.max(0, usedDays - totalAllowance);

    // Count total consecutive days off across all planned trips (including adjacent weekends/bank holidays)
    let totalConsecutiveBreakDays = 0;
    let consecutiveWeekdayBreakDays = 0;
    const visited = new Set();

    tripsThisYear.forEach((trip) => {
      if (trip.category === 'engagement') return;
      // Expand backwards and forwards while days are non-work
      let start = trip.startDate;
      while (true) {
        const prev = addDays(start, -1);
        const info = calendarData.dayMap.get(prev);
        if (info && info.status !== 'work' && info.status !== 'engaged') {
          start = prev;
        } else {
          break;
        }
      }
      let end = trip.endDate;
      while (true) {
        const next = addDays(end, 1);
        const info = calendarData.dayMap.get(next);
        if (info && info.status !== 'work' && info.status !== 'engaged') {
          end = next;
        } else {
          break;
        }
      }

      let curr = start;
      while (curr <= end) {
        if (!visited.has(curr)) {
          visited.add(curr);
          totalConsecutiveBreakDays += 1;
          const dow = parseDate(curr).getUTCDay();
          if (dow !== 0 && dow !== 6) consecutiveWeekdayBreakDays += 1;
        }
        curr = addDays(curr, 1);
      }
    });

    return {
      usedDays,
      remainingDays,
      overBudgetDays,
      bankDaysCount,
      perkDaysCount,
      totalConsecutiveBreakDays,
      consecutiveWeekdayBreakDays,
      tenureDays,
      totalAllowance,
    };
  }, [
    calendarData,
    allowance,
    yearsAtCompany,
    extraDaysPerYear,
    carryOverDays,
    tripsThisYear,
  ]);

  // --- OPTIMISATION ENGINE ---
  // Scans the year for high-ROI bridge opportunities around bank holidays & company perks
  const suggestions = useMemo(() => {
    const days = calendarData.dayDetails;
    const opportunities = [];
    // Same rule as the booked-break span: every day off except home days.
    const isOffForTrip = (d) =>
      d.status !== 'work' && d.status !== 'engaged' && !d.fixedAtHome;
    const seenKeys = new Set();

    // Look for clusters where booking 1 to 5 workdays unlocks 4 to 16 consecutive days off
    for (let i = 0; i < days.length; i++) {
      // Only consider windows anchored by at least one bank holiday or company perk
      if (days[i].fixedAtHome) continue;
      if (!suggestExtensions && days[i].plannedTrip) continue;
      if (days[i].status !== 'bank' && days[i].status !== 'perk') continue;

      // Try taking between 1 and 5 leave days around this anchor
      for (let maxLeave = 1; maxLeave <= 5; maxLeave++) {
        // Explore left & right expansions around day i
        for (let leftWork = 0; leftWork <= maxLeave; leftWork++) {
          const rightWork = maxLeave - leftWork;

          let startIdx = i;
          let leftUsed = 0;
          while (startIdx > 0) {
            const prev = days[startIdx - 1];
            if (prev.fixedAtHome || prev.status === 'engaged') break;
            if (!suggestExtensions && prev.plannedTrip) break;
            if (prev.status === 'work') {
              if (leftUsed < leftWork) {
                leftUsed++;
                startIdx--;
              } else {
                break;
              }
            } else {
              // weekend, bank, company day, or an existing booking is already off
              startIdx--;
            }
          }
          if (startIdx < 0) continue;

          let endIdx = i;
          let rightUsed = 0;
          while (endIdx < days.length - 1) {
            const next = days[endIdx + 1];
            if (next.fixedAtHome || next.status === 'engaged') break;
            if (!suggestExtensions && next.plannedTrip) break;
            if (next.status === 'work') {
              if (rightUsed < rightWork) {
                rightUsed++;
                endIdx++;
              } else {
                break;
              }
            } else {
              endIdx++;
            }
          }
          if (endIdx < 0) continue;

          // Collect actual workdays needed and anchors included
          const leaveDates = [];
          const anchors = new Set();
          const extendedTrips = new Set();
          let leaveAlreadyUsed = 0;
          let touchesHome = false;
          for (let k = startIdx; k <= endIdx; k++) {
            if (days[k].fixedAtHome || days[k].status === 'engaged') {
              touchesHome = true;
              break;
            }
            if (days[k].status === 'work') leaveDates.push(days[k].date);
            if (days[k].status === 'planned') leaveAlreadyUsed += 1;
            if (days[k].bankHolidayName) anchors.add(days[k].bankHolidayName);
            if (days[k].perkName) anchors.add(days[k].perkName);
            if (days[k].plannedTrip) extendedTrips.add(days[k].plannedTrip.title);
          }

          if (touchesHome) continue;
          // With extensions off, a window that runs up to a booked trip would
          // still merge into it, so skip those too.
          if (
            !suggestExtensions &&
            ((startIdx > 0 && days[startIdx - 1].plannedTrip) ||
              (endIdx < days.length - 1 && days[endIdx + 1].plannedTrip))
          ) {
            continue;
          }

          const totalOff = endIdx - startIdx + 1;
          const leaveNeeded = leaveDates.length;
          const leaveForReturn = leaveNeeded + leaveAlreadyUsed;

          if (leaveNeeded === 0 || totalOff < 4) continue;
          const ratio = totalOff / leaveForReturn;

          // Only keep genuinely high-value optimizations (e.g. >= 2.0x return or 9+ days for <=4 days)
          if (ratio < 2.0 && !(totalOff >= 9 && leaveNeeded <= 4)) continue;

          const key = `${days[startIdx].date}_${days[endIdx].date}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);

          // For extensions, measure the break the booked trip(s) give today, so
          // the card can show the return before and after.
          let previous = null;
          if (extendedTrips.size > 0) {
            const spans = new Set();
            let prevOff = 0;
            for (let k = startIdx; k <= endIdx; k++) {
              if (!days[k].plannedTrip || spans.has(k)) continue;
              let a = k;
              while (a > 0 && isOffForTrip(days[a - 1])) a--;
              let b = k;
              while (b < days.length - 1 && isOffForTrip(days[b + 1])) b++;
              for (let x = a; x <= b; x++) spans.add(x);
              prevOff += b - a + 1;
            }
            previous = {
              totalOff: prevOff,
              leave: leaveAlreadyUsed,
              ratio:
                leaveAlreadyUsed > 0
                  ? Number((prevOff / leaveAlreadyUsed).toFixed(1))
                  : null,
              extraDays: totalOff - prevOff,
              extraRatio: Number(((totalOff - prevOff) / leaveNeeded).toFixed(1)),
            };
          }

          // An extension has to be worth it on the extra leave alone.
          if (previous && previous.extraRatio < 1.5) continue;

          const anchorList = Array.from(anchors);
          const primaryAnchor = anchorList[0] || 'Long Weekend';

          opportunities.push({
            id: `opt-${key}`,
            title: `${primaryAnchor.replace('Company Perk: ', '')} Escape`,
            anchorNames: anchorList,
            breakStart: days[startIdx].date,
            breakEnd: days[endIdx].date,
            leaveStart: leaveDates[0],
            leaveEnd: leaveDates[leaveDates.length - 1],
            leaveDates,
            leaveNeeded,
            leaveAlreadyUsed,
            totalOff,
            ratio: Number(ratio.toFixed(1)),
            extendsTrips: Array.from(extendedTrips),
            previous,
          });
        }
      }
    }

    // Deduplicate overlapping windows by keeping the highest ratio / longest break per anchor cluster
    opportunities.sort((a, b) => b.ratio - a.ratio || b.totalOff - a.totalOff);

    const filtered = [];
    for (const opp of opportunities) {
      const overlaps = filtered.some(
        (existing) =>
          opp.breakStart <= existing.breakEnd &&
          opp.breakEnd >= existing.breakStart
      );
      if (!overlaps) {
        filtered.push(opp);
      }
    }

    return filtered.sort((a, b) => a.breakStart.localeCompare(b.breakStart));
  }, [calendarData, suggestExtensions]);

  const visibleSuggestions = useMemo(
    () => suggestions.filter((opp) => !dismissedSuggestions.includes(opp.id)),
    [suggestions, dismissedSuggestions]
  );

  // --- TRIP MIX PLANNER ---
  // Picks the requested number of short and long breaks anywhere in the year,
  // not only around bank holidays, within the leave that is left.
  const mixAdded = useMemo(
    () => ({
      short: tripsThisYear.filter((t) => t.mixKind === 'short').length,
      long: tripsThisYear.filter((t) => t.mixKind === 'long').length,
    }),
    [tripsThisYear]
  );

  const mixPlan = useMemo(() => {
    const days = calendarData.dayDetails;
    const isBlocked = (d) =>
      d.fixedAtHome || d.status === 'engaged' || d.status === 'planned';
    const isFree = (d) => !isBlocked(d) && d.status !== 'work';
    const shortRange = SHORT_TRIP_RANGE;
    const longRange = [longTripDays, longTripDays + 4];
    const maxSpan = longRange[1];

    // Every window is stretched over the free days around it, so a candidate
    // always starts and ends next to a working day.
    const candidates = new Map();
    for (let s = 0; s < days.length; s++) {
      if (isBlocked(days[s])) continue;
      let end = s;
      for (let e = s; e < days.length && e - s < maxSpan; e++) {
        if (isBlocked(days[e])) break;
        end = e;
        let a = s;
        while (a > 0 && isFree(days[a - 1])) a--;
        let b = end;
        while (b < days.length - 1 && isFree(days[b + 1])) b++;
        const totalOff = b - a + 1;
        if (totalOff > maxSpan) break;
        // Do not sit right next to an existing booking or home engagement:
        // adding it would merge into that trip.
        if ((a > 0 && isBlocked(days[a - 1])) || (b < days.length - 1 && isBlocked(days[b + 1]))) continue;
        let kind = null;
        if (totalOff >= longRange[0] && totalOff <= longRange[1]) kind = 'long';
        else if (totalOff >= shortRange[0] && totalOff <= shortRange[1]) kind = 'short';
        if (!kind) continue;
        const key = `${days[a].date}_${days[b].date}`;
        if (candidates.has(key)) continue;
        const leaveDates = [];
        const anchors = new Set();
        let bankAnchor = null;
        for (let k = a; k <= b; k++) {
          if (days[k].status === 'work') leaveDates.push(days[k].date);
          if (days[k].bankHolidayName) {
            anchors.add(days[k].bankHolidayName);
            bankAnchor = bankAnchor || days[k].bankHolidayName.replace(' (Substitute)', '');
          }
          if (days[k].perkName) anchors.add(days[k].perkName.replace('Company Perk: ', ''));
        }
        if (leaveDates.length === 0) continue;
        const id = `mix-${key}`;
        if (dismissedSuggestions.includes(id)) continue;
        const anchorNames = Array.from(anchors);
        const month = parseDate(days[a].date).toLocaleString('en-GB', {
          month: 'long',
          timeZone: 'UTC',
        });
        candidates.set(key, {
          id,
          kind,
          title: `${kind === 'long' ? 'Long' : 'Short'} break${bankAnchor ? ` · ${bankAnchor}` : ` · ${month}`}`,
          anchorNames,
          breakStart: days[a].date,
          breakEnd: days[b].date,
          leaveStart: leaveDates[0],
          leaveEnd: leaveDates[leaveDates.length - 1],
          leaveDates,
          leaveNeeded: leaveDates.length,
          leaveAlreadyUsed: 0,
          totalOff,
          ratio: Number((totalOff / leaveDates.length).toFixed(1)),
          extendsTrips: [],
        });
      }
    }

    const wantedLong = Math.max(0, longTripCount - mixAdded.long);
    const wantedShort = Math.max(0, shortTripCount - mixAdded.short);
    let leaveLeft = metrics.remainingDays;
    const picked = [];
    const MIN_GAP_DAYS = 7;
    const clashes = (c) =>
      picked.some(
        (p) =>
          c.breakStart <= addDays(p.breakEnd, MIN_GAP_DAYS) &&
          c.breakEnd >= addDays(p.breakStart, -MIN_GAP_DAYS)
      );
    const pick = (kind, count) => {
      const pool = [...candidates.values()]
        .filter((c) => c.kind === kind)
        .sort(
          (x, y) =>
            y.ratio - x.ratio ||
            y.totalOff - x.totalOff ||
            x.leaveNeeded - y.leaveNeeded
        );
      let found = 0;
      for (const c of pool) {
        if (found >= count) break;
        if (c.leaveNeeded > leaveLeft || clashes(c)) continue;
        picked.push(c);
        leaveLeft -= c.leaveNeeded;
        found++;
      }
      return found;
    };
    // Long breaks first: they are harder to fit and need the most leave.
    const foundLong = pick('long', wantedLong);
    const foundShort = pick('short', wantedShort);

    return {
      items: picked.sort((x, y) => x.breakStart.localeCompare(y.breakStart)),
      wantedLong,
      wantedShort,
      missingLong: wantedLong - foundLong,
      missingShort: wantedShort - foundShort,
      leaveNeeded: picked.reduce((acc, c) => acc + c.leaveNeeded, 0),
    };
  }, [
    calendarData,
    dismissedSuggestions,
    shortTripCount,
    longTripCount,
    longTripDays,
    mixAdded,
    metrics.remainingDays,
  ]);

  // --- HANDLERS ---
  const handleAddTrip = (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newStart || !newEnd || newEnd < newStart) return;

    const trip = {
      id: `trip-${Date.now()}`,
      title: newTitle.trim(),
      startDate: newStart,
      endDate: newEnd,
      category: newCategory,
      destination: newDestination,
      tripType: newCategory === 'engagement' ? 'home' : newTripType,
      isSuggested: false,
    };

    setPlannedTrips((prev) =>
      [...prev, trip].sort((a, b) => a.startDate.localeCompare(b.startDate))
    );
    setNewTitle('');
    setDatesTouched({ start: false, end: false });
  };

  // Picking one date moves the other to two weeks away, unless the user
  // already chose it and the range is still valid.
  const TRIP_GAP_DAYS = 14;
  const clampToYear = (dateStr) => {
    if (dateStr < `${year}-01-01`) return `${year}-01-01`;
    if (dateStr > `${year}-12-31`) return `${year}-12-31`;
    return dateStr;
  };
  const handleStartChange = (value) => {
    setNewStart(value);
    if (!value) return;
    if (!datesTouched.end || newEnd < value) {
      setNewEnd(clampToYear(addDays(value, TRIP_GAP_DAYS)));
    }
    setDatesTouched((t) => ({ ...t, start: true }));
  };
  const handleEndChange = (value) => {
    setNewEnd(value);
    if (!value) return;
    if (!datesTouched.start || newStart > value) {
      setNewStart(clampToYear(addDays(value, -TRIP_GAP_DAYS)));
    }
    setDatesTouched((t) => ({ ...t, end: true }));
  };

  const handleApplySuggestion = (opp) => {
    setPlannedTrips((prev) => {
      const touching = prev.filter(
        (trip) =>
          trip.category !== 'engagement' &&
          opp.leaveStart <= addDays(trip.endDate, 1) &&
          opp.leaveEnd >= addDays(trip.startDate, -1)
      );
      if (touching.length === 0) {
        const trip = {
          id: `trip-${opp.id}-${Date.now()}`,
          title: opp.title,
          startDate: opp.leaveStart,
          endDate: opp.leaveEnd,
          category: 'holiday',
          tripType: opp.totalOff >= 8 ? 'long' : 'home',
          destination: 'UK',
          isSuggested: true,
          ...(opp.kind ? { mixKind: opp.kind } : {}),
        };
        return [...prev, trip].sort((a, b) =>
          a.startDate.localeCompare(b.startDate)
        );
      }
      const host = touching[0];
      const startDate = [host.startDate, opp.leaveStart].sort()[0];
      const endDate = [host.endDate, opp.leaveEnd].sort().at(-1);
      return prev
        .filter((trip) => trip === host || !touching.includes(trip))
        .map((trip) =>
          trip === host ? { ...trip, startDate, endDate } : trip
        )
        .sort((a, b) => a.startDate.localeCompare(b.startDate));
    });
  };

  const handleRemoveTrip = (id) => {
    setPlannedTrips((prev) => prev.filter((t) => t.id !== id));
  };

  const handleClearAll = () => {
    if (
      plannedTrips.length > 0 &&
      !window.confirm('Remove every holiday and engagement from your plan?')
    ) {
      return;
    }
    setPlannedTrips([]);
    setBudgetQuotes({});
    setDismissedSuggestions([]);
    setDayMenu(null);
  };

  const assignCalendarDay = (date, kind) => {
    const exciseDate = (trips) => {
      const next = [];
      trips.forEach((trip) => {
        if (date < trip.startDate || date > trip.endDate) {
          next.push(trip);
          return;
        }
        if (trip.startDate === trip.endDate) return;
        if (date === trip.startDate) {
          next.push({ ...trip, startDate: addDays(date, 1) });
        } else if (date === trip.endDate) {
          next.push({ ...trip, endDate: addDays(date, -1) });
        } else {
          next.push({ ...trip, endDate: addDays(date, -1) });
          next.push({
            ...trip,
            id: `${trip.id}-split-${date}`,
            startDate: addDays(date, 1),
          });
        }
      });
      return next;
    };

    setPlannedTrips((prev) => {
      let trips = exciseDate(prev);
      if (kind === 'clear') {
        return trips.sort((a, b) => a.startDate.localeCompare(b.startDate));
      }
      const category = kind === 'engagement' ? 'engagement' : 'holiday';
      const prevDay = addDays(date, -1);
      const nextDay = addDays(date, 1);
      const before = trips.find(
        (trip) => trip.category === category && trip.endDate === prevDay
      );
      const after = trips.find(
        (trip) => trip.category === category && trip.startDate === nextDay
      );
      if (before && after) {
        trips = trips
          .filter((trip) => trip !== after)
          .map((trip) =>
            trip === before ? { ...trip, endDate: after.endDate } : trip
          );
      } else if (before) {
        trips = trips.map((trip) =>
          trip === before ? { ...trip, endDate: date } : trip
        );
      } else if (after) {
        trips = trips.map((trip) =>
          trip === after ? { ...trip, startDate: date } : trip
        );
      } else {
        trips = [
          ...trips,
          {
            id: `trip-${date}-${kind}`,
            title: kind === 'engagement' ? 'Day at home' : 'Holiday',
            startDate: date,
            endDate: date,
            category,
            tripType: kind === 'engagement' ? 'home' : 'short',
            destination: 'UK',
            isSuggested: false,
          },
        ];
      }
      return trips.sort((a, b) => a.startDate.localeCompare(b.startDate));
    });
    setDayMenu(null);
  };

  const handleDismissSuggestion = (id) => {
    setDismissedSuggestions((prev) =>
      prev.includes(id) ? prev : [...prev, id]
    );
  };

  const handleDownloadPlan = () => {
    const tierLabels = { cheap: 'Cheap', comfort: 'Comfort', luxury: 'Luxury' };
    const typeLabels = {
      home: 'Stay at home',
      staycation: 'Staycation',
      short: 'Short-haul',
      long: 'Long-haul',
    };
    const costByTrip = new Map(
      budgetBreakdown.items.map((item) => [item.trip.id, item[selectedTier].total])
    );

    const trips = tripsThisYear.map((trip) => {
      const span = calculateFullBreakSpan(trip);
      const isEngagement = trip.category === 'engagement';
      let kindLabel = 'Holiday';
      let pillClass = '';
      if (isEngagement) kindLabel = 'Home engagement';
      else if (trip.category === 'wedding') {
        kindLabel = 'Wedding / event';
        pillClass = 'wedding';
      } else if (trip.category === 'personal') kindLabel = 'Personal';
      if (trip.mixKind) {
        kindLabel = trip.mixKind === 'long' ? 'Long break' : 'Short break';
        pillClass = trip.mixKind;
      }
      return {
        title: trip.title,
        kindLabel,
        pillClass,
        isEngagement,
        leaveRange: formatRange(trip.startDate, trip.endDate),
        breakRange: formatRange(span.start, span.end),
        totalDays: span.totalDays,
        destination: destinationById(trip.destination).name,
        tripTypeLabel: isEngagement ? '' : typeLabels[trip.tripType || 'short'],
        leave: calculateTripLeaveCost(trip),
        cost: costByTrip.get(trip.id) || 0,
      };
    });

    const toRow = (opp) => ({
      title: opp.extendsTrips?.length
        ? `Extend ${opp.extendsTrips.join(' + ')}${
            opp.previous?.ratio != null
              ? ` (${opp.previous.ratio}x now → ${opp.ratio}x)`
              : ''
          }`
        : opp.title,
      kind: opp.kind,
      leaveRange: formatRange(opp.leaveStart, opp.leaveEnd),
      breakRange: formatRange(opp.breakStart, opp.breakEnd),
      leaveNeeded: opp.leaveNeeded,
      totalOff: opp.totalOff,
      ratio: opp.ratio,
    });

    const months = Array.from({ length: 13 }).map((_, monthIdx) => {
      const isJanuaryEdge = monthIdx === 12;
      const calYear = isJanuaryEdge ? year + 1 : year;
      const calMonth = isJanuaryEdge ? 0 : monthIdx;
      const daysInMonth = isJanuaryEdge
        ? 7
        : new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
      const days = Array.from({ length: daysInMonth }).map((__, dIdx) => {
        const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(dIdx + 1).padStart(2, '0')}`;
        const info = calendarData.dayMap.get(dateStr);
        const covered = breakCoverage.get(dateStr);
        let kind = '';
        let label = formatReadableDate(dateStr);
        if (info?.engagement) {
          kind = 'home';
          label += `: ${info.engagement.title}`;
        } else if (covered) {
          kind = covered.dayKind === 'weekend' ? 'stretch' : covered.dayKind;
          label += `: ${covered.trip.title} · ${covered.dayLabel}`;
        } else if (info?.status === 'bank') {
          kind = 'bank';
          label += `: ${info.bankHolidayName}`;
        } else if (info?.status === 'perk') {
          kind = 'perk';
          label += `: ${info.perkName}`;
        } else if (info?.status === 'weekend') {
          kind = 'weekend';
        } else if (suggestedLeave.has(dateStr) && info?.status === 'work') {
          kind = 'suggest';
          label += ': Suggested leave';
        }
        return { day: dIdx + 1, kind, label };
      });
      return {
        name: isJanuaryEdge
          ? `1–7 January ${year + 1}`
          : new Date(Date.UTC(year, monthIdx, 1)).toLocaleString('en-GB', {
              month: 'long',
              timeZone: 'UTC',
            }),
        leadingBlanks:
          (new Date(Date.UTC(calYear, calMonth, 1)).getUTCDay() + 6) % 7,
        days,
      };
    });

    const allowanceNote = [
      `${allowance} base`,
      metrics.tenureDays > 0 ? `${metrics.tenureDays} for time at the company` : '',
      carryOverDays > 0 ? `${carryOverDays} carried over` : '',
    ]
      .filter(Boolean)
      .join(' + ');

    downloadHolidayReport(`holiday-plan-${year}.html`, {
      year,
      countryName: countryConfig.name,
      currency,
      tierLabel: tierLabels[selectedTier],
      stats: [
        {
          label: 'Leave used',
          value: `${metrics.usedDays} / ${metrics.totalAllowance}`,
          note: allowanceNote,
        },
        {
          label: 'Leave remaining',
          value: `${metrics.remainingDays} days`,
          note:
            metrics.overBudgetDays > 0
              ? `${metrics.overBudgetDays} days over allowance`
              : '',
        },
        {
          label: 'Days off in booked breaks',
          value: metrics.totalConsecutiveBreakDays,
          note:
            metrics.usedDays > 0
              ? `${(metrics.totalConsecutiveBreakDays / metrics.usedDays).toFixed(1)}x leave multiplier`
              : '',
        },
        {
          label: 'Free days',
          value: metrics.bankDaysCount + metrics.perkDaysCount,
          note: `${metrics.bankDaysCount} bank holidays · ${metrics.perkDaysCount} company days`,
        },
        {
          label: `Est. budget (${tierLabels[selectedTier]})`,
          value: `${currency}${budgetBreakdown.totals[selectedTier].toLocaleString()}`,
          note: `${travellers} traveller${travellers === 1 ? '' : 's'}`,
        },
      ],
      trips,
      mixPlan: mixPlan.items.map(toRow),
      bridges: visibleSuggestions.map(toRow),
      months,
    });
  };

  const calculateTripLeaveCost = (trip) => {
    let count = 0;
    let curr = trip.startDate;
    while (curr <= trip.endDate) {
      const info = calendarData.dayMap.get(curr);
      if (
        trip.category !== 'engagement' &&
        info &&
        info.status === 'planned'
      ) {
        count++;
      }
      curr = addDays(curr, 1);
    }
    return count;
  };

  const calculateFullBreakSpan = (trip) => {
    let start = trip.startDate;
    while (true) {
      const prev = addDays(start, -1);
      const info = calendarData.dayMap.get(prev);
      if (info && info.status !== 'work' && info.status !== 'engaged') start = prev;
      else break;
    }
    let end = trip.endDate;
    while (true) {
      const next = addDays(end, 1);
      const info = calendarData.dayMap.get(next);
      if (info && info.status !== 'work' && info.status !== 'engaged') end = next;
      else break;
    }
    const diff =
      Math.round((parseDate(end) - parseDate(start)) / (1000 * 60 * 60 * 24)) +
      1;
    return { start, end, totalDays: diff };
  };

  const breakCoverage = useMemo(() => {
    const map = new Map();
    tripsThisYear.forEach((trip) => {
      if (trip.category === 'engagement') return;
      const span = calculateFullBreakSpan(trip);
      let curr = span.start;
      while (curr <= span.end) {
        const info = calendarData.dayMap.get(curr);
        if (info) {
          let dayKind = 'weekend';
          let dayLabel = 'Weekend';
          if (info.bankHolidayName) {
            dayKind = 'bank';
            dayLabel = `Bank holiday · ${info.bankHolidayName}`;
          } else if (info.perkName) {
            dayKind = 'perk';
            dayLabel = info.perkName;
          } else if (info.status === 'planned') {
            dayKind = 'leave';
            dayLabel = 'Leave';
          }
          map.set(curr, { trip, span, dayKind, dayLabel });
        }
        curr = addDays(curr, 1);
      }
    });
    return map;
  }, [tripsThisYear, calendarData]);

  // --- BUDGET ESTIMATOR ENGINE ---
  const budgetBreakdown = useMemo(() => {
    // Rates per person in local currency units
    const rates = {
      home: {
        cheap: { flight: 0, nightly: 0, daily: 20 },
        comfort: { flight: 0, nightly: 0, daily: 40 },
        luxury: { flight: 0, nightly: 0, daily: 70 },
      },
      staycation: {
        cheap: { flight: 35, nightly: 65, daily: 35 },
        comfort: { flight: 70, nightly: 145, daily: 65 },
        luxury: { flight: 140, nightly: 340, daily: 130 },
      },
      short: {
        cheap: { flight: 110, nightly: 75, daily: 45 },
        comfort: { flight: 240, nightly: 170, daily: 85 },
        luxury: { flight: 580, nightly: 420, daily: 180 },
      },
      long: {
        cheap: { flight: 520, nightly: 85, daily: 50 },
        comfort: { flight: 950, nightly: 210, daily: 100 },
        luxury: { flight: 2600, nightly: 550, daily: 230 },
      },
    };

    const items = tripsThisYear
      .filter((trip) => trip.category !== 'engagement')
      .map((trip) => {
      const span = calculateFullBreakSpan(trip);
      const nights = Math.max(1, span.totalDays - 1);
      const typeRates = rates[trip.tripType || 'short'];
      const destination = destinationById(trip.destination);

      const quote = budgetQuotes[trip.id] || {};
      const picked = (typed, suggested) => {
        if (typed === undefined || typed === '') {
          return { amount: suggested, custom: false };
        }
        const n = Number(typed);
        if (!Number.isFinite(n)) return { amount: suggested, custom: false };
        return { amount: Math.max(0, Math.round(n)), custom: true };
      };

      const computeTier = (tierKey) => {
        const stayingHome = (trip.tripType || 'short') === 'home';
        const r = typeRates[tierKey];
        const suggestedTransport = stayingHome ? 0 : r.flight * travellers;
        // Couples/groups share rooms slightly (0.65x per additional person)
        const roomFactor = travellers === 1 ? 1 : 1 + (travellers - 1) * 0.65;
        const suggestedAccommodation = stayingHome
          ? 0
          : Math.round(r.nightly * nights * roomFactor * destination.cost);
        const foodAndActivities =
          stayingHome || !includeFood
            ? 0
            : Math.round(r.daily * span.totalDays * travellers * destination.cost);
        const transport = stayingHome
          ? { amount: 0, custom: false }
          : picked(quote.transport, suggestedTransport);
        const accommodation = stayingHome
          ? { amount: 0, custom: false }
          : picked(quote.accommodation, suggestedAccommodation);
        return {
          transport: transport.amount,
          accommodation: accommodation.amount,
          suggestedTransport,
          suggestedAccommodation,
          customTransport: transport.custom,
          customAccommodation: accommodation.custom,
          foodAndActivities,
          total: transport.amount + accommodation.amount + foodAndActivities,
        };
      };

      return {
        trip,
        span,
        nights,
        destination,
        cheap: computeTier('cheap'),
        comfort: computeTier('comfort'),
        luxury: computeTier('luxury'),
      };
    });

    const totals = {
      cheap: items.reduce((acc, i) => acc + i.cheap.total, 0),
      comfort: items.reduce((acc, i) => acc + i.comfort.total, 0),
      luxury: items.reduce((acc, i) => acc + i.luxury.total, 0),
    };

    return { items, totals };
  }, [tripsThisYear, travellers, calendarData, budgetQuotes, includeFood]);

  // Update default new trip dates when year changes
  const handleYearChange = (newYear) => {
    setYear(newYear);
    setNewStart(`${newYear}-06-07`);
    setNewEnd(`${newYear}-06-21`);
    setDatesTouched({ start: false, end: false });
    window.scrollTo(0, 0);
  };

  const suggestedLeave = new Set([
    ...visibleSuggestions.flatMap((opp) => opp.leaveDates),
    ...mixPlan.items.flatMap((opp) => opp.leaveDates),
  ]);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-emerald-100 selection:text-emerald-900">
      {/* TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/90 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-800 text-white flex items-center justify-center shadow-sm">
              <CalendarDays className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <div className="font-semibold tracking-tight text-stone-900 text-base">
                Holidays maximiser
              </div>
              <div className="hidden sm:block text-xs text-stone-400 font-normal">
                Get more days off from your annual leave
              </div>
            </div>
          </div>

          {/* Segmented Step Navigation */}
          <nav className="flex items-center bg-stone-200/70 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('setup')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                activeTab === 'setup'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>1. Setup</span>
            </button>
            <button
              onClick={() => setActiveTab('optimise')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                activeTab === 'optimise'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
              <span>2. Optimise</span>
              {visibleSuggestions.length > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 bg-emerald-100 text-emerald-800 text-[10px] font-semibold rounded-full">
                  {visibleSuggestions.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('budget')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                activeTab === 'budget'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <PoundSterling className="w-3.5 h-3.5" />
              <span>3. Budget</span>
            </button>
          </nav>

          {/* Compact Leave Pill */}
          <div className="hidden md:flex items-center gap-2 text-xs bg-white border border-stone-200 px-3 py-1.5 rounded-full shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
            <span className="text-stone-500">Remaining:</span>
            <span className="font-semibold text-stone-900">
              {metrics.remainingDays} / {metrics.totalAllowance}d
            </span>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* ============================================================ */}
        {/* TAB 1: START / SETUP PAGE                                    */}
        {/* ============================================================ */}
        {activeTab === 'setup' && (
          <div className="space-y-8 animate-fadeIn">
            {/* Hero Header */}
            <div className="max-w-2xl">
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900">
                Design your year off.
              </h1>
              <p className="mt-2 text-stone-500 text-sm sm:text-base leading-relaxed">
                Enter your annual leave allowance, company perks, and fixed
                commitments like weddings. We’ll map your bank holidays and find
                where a few days of leave unlock long breaks.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Core Settings & Perks */}
              <div className="lg:col-span-6 space-y-6">
                {/* Card 1: Year, Country & Allowance */}
                <section className="bg-white rounded-2xl border border-stone-200/90 p-6 shadow-2xs space-y-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
                      Core Allowance
                    </h2>
                    <span className="text-xs text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full font-medium">
                      +{metrics.bankDaysCount} bank holidays included
                    </span>
                  </div>

                  {/* Year Selector */}
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-2">
                      Which year are you optimising?
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[2026, 2027, 2028].map((y) => (
                        <button
                          key={y}
                          type="button"
                          onClick={() => handleYearChange(y)}
                          className={`py-2.5 rounded-xl text-sm font-medium border transition-all ${
                            year === y
                              ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                              : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          {y}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Country Selector */}
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-2">
                      Country / Region (for public bank holidays)
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <select
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                      >
                        {Object.entries(PUBLIC_HOLIDAYS).map(([code, data]) => (
                          <option key={code} value={code}>
                            {data.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Annual Leave Days */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-medium text-stone-600">
                        Annual leave allowance (excluding bank holidays)
                      </label>
                      <span className="text-lg font-semibold text-emerald-800">
                        {allowance} days
                      </span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="45"
                      value={allowance}
                      onChange={(e) => setAllowance(Number(e.target.value))}
                      className="w-full accent-emerald-800 cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] text-stone-400 mt-1">
                      <span>10 days</span>
                      <span>25 days (UK Avg)</span>
                      <span>45 days</span>
                    </div>
                    <p className="mt-2 text-xs text-stone-500">
                      {metrics.totalAllowance} days you can book
                      {metrics.tenureDays > 0 || carryOverDays > 0
                        ? ` (${allowance} base${
                            metrics.tenureDays > 0
                              ? ` + ${metrics.tenureDays} for time at the company`
                              : ''
                          }${
                            carryOverDays > 0
                              ? ` + ${carryOverDays} carried over`
                              : ''
                          })`
                        : ''}
                    </p>
                  </div>
                </section>

                {/* Card 2: Extra Company Days Off */}
                <section className="bg-white rounded-2xl border border-stone-200/90 p-6 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
                      Company Perks & Extra Days
                    </h2>
                    {metrics.perkDaysCount > 0 && (
                      <span className="text-xs text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full font-medium">
                        +{metrics.perkDaysCount} bonus workdays off
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500">
                    Toggle recurring company days off—our optimiser will treat
                    these as free bridge days.
                  </p>

                  <div className="space-y-2.5">
                    <label className="flex items-center justify-between p-3 rounded-xl border border-stone-200/80 hover:bg-stone-50/80 cursor-pointer transition-colors">
                      <div>
                        <div className="text-sm font-medium text-stone-800">
                          Wellbeing day (last Friday of every month)
                        </div>
                        <div className="text-xs text-stone-400">
                          Adds up to 12 extra long weekends a year
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={lastFridayOff}
                        onChange={(e) => setLastFridayOff(e.target.checked)}
                        className="w-4 h-4 accent-emerald-800 rounded"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3 rounded-xl border border-stone-200/80 hover:bg-stone-50/80 cursor-pointer transition-colors">
                      <div>
                        <div className="text-sm font-medium text-stone-800">
                          First Friday of every month off
                        </div>
                        <div className="text-xs text-stone-400">
                          Monthly wellness / recharge Friday
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={firstFridayOff}
                        onChange={(e) => setFirstFridayOff(e.target.checked)}
                        className="w-4 h-4 accent-emerald-800 rounded"
                      />
                    </label>

                    <div className="p-3 rounded-xl border border-stone-200/80 space-y-2.5">
                      <label className="flex items-center justify-between cursor-pointer">
                        <div>
                          <div className="text-sm font-medium text-stone-800">
                            Birthday day off
                          </div>
                          <div className="text-xs text-stone-400">
                            Paid day off on your birthday
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={birthdayOff}
                          onChange={(e) => setBirthdayOff(e.target.checked)}
                          className="w-4 h-4 accent-emerald-800 rounded"
                        />
                      </label>
                      {birthdayOff && (
                        <div className="pt-1 flex items-center gap-2">
                          <span className="text-xs text-stone-500">Date:</span>
                          <input
                            type="date"
                            value={birthdayDate}
                            min={`${year}-01-01`}
                            max={`${year}-12-31`}
                            onChange={(e) => setBirthdayDate(e.target.value)}
                            className="text-xs bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5"
                          />
                        </div>
                      )}
                    </div>

                    <label className="flex items-center justify-between p-3 rounded-xl border border-stone-200/80 hover:bg-stone-50/80 cursor-pointer transition-colors">
                      <div>
                        <div className="text-sm font-medium text-stone-800">
                          Christmas – New Year office closure
                        </div>
                        <div className="text-xs text-stone-400">
                          29–31 Dec gifted without deducting allowance
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={christmasClosure}
                        onChange={(e) => setChristmasClosure(e.target.checked)}
                        className="w-4 h-4 accent-emerald-800 rounded"
                      />
                    </label>

                    <div className="p-3 rounded-xl border border-stone-200/80 space-y-2.5">
                      <label className="flex items-center justify-between cursor-pointer">
                        <div>
                          <div className="text-sm font-medium text-stone-800">
                            Culture day
                          </div>
                          <div className="text-xs text-stone-400">
                            One extra company day. Leave the date empty and it is placed on a booked weekday so that day does not use leave.
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={cultureDay}
                          onChange={(e) => setCultureDay(e.target.checked)}
                          className="w-4 h-4 accent-emerald-800 rounded"
                        />
                      </label>
                      {cultureDay && (
                        <div className="pt-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-stone-500">
                              Fixed date (optional):
                            </span>
                            <input
                              type="date"
                              value={cultureDate}
                              min={`${year}-01-01`}
                              max={`${year}-12-31`}
                              onChange={(e) => setCultureDate(e.target.value)}
                              className="text-xs bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5"
                            />
                            {cultureDate && (
                              <button
                                type="button"
                                onClick={() => setCultureDate('')}
                                className="text-[11px] text-stone-500 hover:text-stone-800"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                          <p className="text-[11px] text-stone-500">
                            {cultureDate
                              ? 'This date is a company day and does not use leave, even if a holiday covers it.'
                              : calendarData.placedCulture
                                ? `Placed on ${formatReadableDate(calendarData.placedCulture)} inside a booked holiday. That day does not use leave.`
                                : 'Add a holiday with a weekday and this day will sit inside it.'}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="p-3 rounded-xl border border-stone-200/80 space-y-3">
                      <div>
                        <div className="text-sm font-medium text-stone-800">
                          Extra days for time at the company
                        </div>
                        <div className="text-xs text-stone-400">
                          Added to your allowance. {metrics.tenureDays} extra{' '}
                          {metrics.tenureDays === 1 ? 'day' : 'days'} this year.
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="text-xs text-stone-500">
                          Years at the company
                          <input
                            type="number"
                            min="0"
                            max="40"
                            value={yearsAtCompany}
                            onChange={(e) =>
                              setYearsAtCompany(
                                Math.max(0, Number(e.target.value) || 0)
                              )
                            }
                            className="mt-1 w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-sm text-stone-800"
                          />
                        </label>
                        <label className="text-xs text-stone-500">
                          Extra days per year
                          <input
                            type="number"
                            min="0"
                            max="10"
                            value={extraDaysPerYear}
                            onChange={(e) =>
                              setExtraDaysPerYear(
                                Math.max(0, Number(e.target.value) || 0)
                              )
                            }
                            className="mt-1 w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-sm text-stone-800"
                          />
                        </label>
                      </div>
                    </div>

                    <label className="block p-3 rounded-xl border border-stone-200/80 space-y-2">
                      <div>
                        <div className="text-sm font-medium text-stone-800">
                          Days carried over
                        </div>
                        <div className="text-xs text-stone-400">
                          Unused leave brought in from last year
                        </div>
                      </div>
                      <input
                        type="number"
                        min="0"
                        max="20"
                        value={carryOverDays}
                        onChange={(e) =>
                          setCarryOverDays(
                            Math.max(0, Number(e.target.value) || 0)
                          )
                        }
                        className="w-24 bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-sm text-stone-800"
                      />
                    </label>
                  </div>
                </section>
              </div>

              {/* Right Column: Fixed / Already Planned Holidays */}
              <div className="lg:col-span-6 space-y-6">
                <section className="bg-white rounded-2xl border border-stone-200/90 p-6 shadow-2xs space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
                        Fixed & Planned Holidays
                      </h2>
                      <div className="flex items-center gap-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setPlannedTrips(DEFAULT_TRIPS.map((trip) => ({ ...trip })))}
                          className="text-[11px] font-medium text-stone-500 hover:text-stone-900 underline underline-offset-2"
                        >
                          Reset
                        </button>
                        <span className="text-stone-300 text-[11px]">·</span>
                        <button
                          type="button"
                          onClick={handleClearAll}
                          className="text-[11px] font-medium text-rose-600 hover:text-rose-800 underline underline-offset-2"
                        >
                          Clear all
                        </button>
                      </div>
                    </div>
                    <div className="text-xs text-stone-500 text-right">
                      {metrics.usedDays} of {metrics.totalAllowance} days allocated
                      {cultureDay && (
                        <span className="block text-[11px] text-stone-400 mt-1">
                          {cultureDate || calendarData.placedCulture
                            ? `Culture day used on ${formatReadableDate(cultureDate || calendarData.placedCulture)}`
                            : 'Culture day not used yet'}
                        </span>
                      )}
                    </div>
                  </div>
                  <ul className="text-xs text-stone-500 list-disc pl-4 space-y-0.5">
                    <li>Add weddings, events or trips you already know about.</li>
                    <li>Only normal weekdays use leave.</li>
                    <li>Weekends, bank holidays and company days stay free.</li>
                    <li>Home engagements aren’t leave and block suggestions.</li>
                  </ul>

                  {/* Add Trip Form */}
                  <form
                    onSubmit={handleAddTrip}
                    className="bg-stone-50/90 border border-stone-200/80 rounded-xl p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="e.g., Cousin's Wedding, Italy Trip"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className="sm:col-span-2 bg-white border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-700"
                        required
                      />
                      <div>
                        <label className="block text-[11px] text-stone-500 mb-1">
                          Start Date
                        </label>
                        <input
                          type="date"
                          value={newStart}
                          min={`${year}-01-01`}
                          max={`${year}-12-31`}
                          onChange={(e) => handleStartChange(e.target.value)}
                          className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-stone-500 mb-1">
                          End Date
                        </label>
                        <input
                          type="date"
                          value={newEnd}
                          min={`${year}-01-01`}
                          max={`${year}-12-31`}
                          onChange={(e) => handleEndChange(e.target.value)}
                          className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-stone-500 mb-1">
                          Occasion
                        </label>
                        <select
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value)}
                          className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          <option value="holiday">Holiday / Break</option>
                          <option value="wedding">Wedding / Event</option>
                          <option value="personal">Personal / Life Admin</option>
                          <option value="engagement">
                            Home engagement (not leave)
                          </option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-stone-500 mb-1">
                          Destination country
                        </label>
                        <select
                          value={newDestination}
                          onChange={(e) => setNewDestination(e.target.value)}
                          className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          {DESTINATIONS.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-stone-500 mb-1">
                          Travel Distance (for Budget)
                        </label>
                        <select
                          value={newTripType}
                          onChange={(e) => setNewTripType(e.target.value)}
                          className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          <option value="home">Stay at home</option>
                          <option value="staycation">Staycation / Local</option>
                          <option value="short">Short-Haul (e.g. Europe)</option>
                          <option value="long">Long-Haul / Intercontinental</option>
                        </select>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add to My Year
                    </button>
                  </form>

                  {/* Planned List */}
                  <div className="space-y-2.5">
                    {tripsThisYear.length === 0 ? (
                      <div className="text-center py-8 text-xs text-stone-400 border border-dashed border-stone-200 rounded-xl">
                        No holidays added yet. Add fixed dates above or jump to
                        Optimise for smart suggestions.
                      </div>
                    ) : (
                      tripsThisYear.map((trip) => {
                        const leaveCost = calculateTripLeaveCost(trip);
                        const span = calculateFullBreakSpan(trip);
                        return (
                          <div
                            key={trip.id}
                            className="flex items-center justify-between p-3.5 rounded-xl border border-stone-200/80 bg-white hover:border-stone-300 transition-all"
                          >
                            <div className="flex items-start gap-3">
                              <div
                                className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  trip.category === 'wedding'
                                    ? 'bg-rose-50 text-rose-600'
                                    : trip.isSuggested
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-stone-100 text-stone-700'
                                }`}
                              >
                                {trip.category === 'wedding' ? (
                                  <Heart className="w-4 h-4" />
                                ) : (
                                  <Plane className="w-4 h-4" />
                                )}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium text-stone-900">
                                    {trip.title}
                                  </span>
                                  {trip.isSuggested && (
                                    <span className="text-[10px] px-1.5 py-0.5 bg-emerald-50 text-emerald-700 rounded font-medium">
                                      Optimised
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-stone-500 mt-0.5">
                                  {formatRange(trip.startDate, trip.endDate)} ·{' '}
                                  {destinationById(trip.destination).name} ·{' '}
                                  <span className="text-stone-700 font-medium">
                                    {trip.category === 'engagement'
                                      ? 'Home engagement, no leave'
                                      : `${leaveCost} leave ${leaveCost === 1 ? 'day' : 'days'}`}
                                  </span>{' '}
                                  <span className="text-emerald-700">
                                    ({span.totalDays} days total off)
                                  </span>
                                </div>
                              </div>
                            </div>

                            <button
                              onClick={() => handleRemoveTrip(trip.id)}
                              className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                              title="Remove"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>

                {/* Primary CTA */}
                <button
                  onClick={() => setActiveTab('optimise')}
                  className="w-full py-3.5 px-6 bg-emerald-800 hover:bg-emerald-900 text-white rounded-2xl font-medium text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Optimise My {year} Holidays</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: OPTIMISER & RESULTS PAGE                              */}
        {/* ============================================================ */}
        {activeTab === 'optimise' && (
          <div className="space-y-8 animate-fadeIn">
            {/* Top Summary Metrics Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-stone-200/90 shadow-2xs">
                <div className="text-xs text-stone-400 font-medium">
                  Leave Allocated
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-2xl font-semibold text-stone-900">
                    {metrics.usedDays}
                  </span>
                  <span className="text-xs text-stone-500">
                    / {metrics.totalAllowance} days
                  </span>
                </div>
                {cultureDay && (
                  <div className="mt-2 text-[11px] text-stone-500">
                    {cultureDate || calendarData.placedCulture
                      ? `Culture day used on ${formatReadableDate(cultureDate || calendarData.placedCulture)}`
                      : 'Culture day not used yet'}
                  </div>
                )}
                <div className="mt-2.5 w-full bg-stone-100 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      metrics.overBudgetDays > 0
                        ? 'bg-rose-500'
                        : 'bg-emerald-700'
                    }`}
                    style={{
                      width: `${Math.min(100, (metrics.usedDays / metrics.totalAllowance) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-stone-200/90 shadow-2xs">
                <div className="text-xs text-stone-400 font-medium">
                  Remaining to Book
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-2xl font-semibold text-emerald-800">
                    {metrics.remainingDays}
                  </span>
                  <span className="text-xs text-stone-500">days left</span>
                </div>
                <div className="mt-2 text-[11px] text-stone-400">
                  {metrics.overBudgetDays > 0
                    ? `${metrics.overBudgetDays} days over allowance`
                    : 'Ready to assign below'}
                  {cultureDay && (
                    <span className="block text-stone-500 mt-0.5">
                      {cultureDate || calendarData.placedCulture
                        ? `Culture day used on ${formatReadableDate(cultureDate || calendarData.placedCulture)}`
                        : 'Culture day not used yet'}
                    </span>
                  )}
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-stone-200/90 shadow-2xs">
                <div className="text-xs text-stone-400 font-medium">
                  Consecutive Break Days
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-2xl font-semibold text-stone-900">
                    {metrics.totalConsecutiveBreakDays}
                  </span>
                  <span className="text-xs text-stone-500">days off</span>
                </div>
                <div className="mt-1 text-[11px] text-stone-500">
                  {metrics.consecutiveWeekdayBreakDays} excluding weekends
                </div>
                <div className="mt-1 text-[11px] text-emerald-700 font-medium">
                  {metrics.usedDays > 0
                    ? `${(
                        metrics.totalConsecutiveBreakDays / metrics.usedDays
                      ).toFixed(1)}x leave multiplier`
                    : 'Add trips to calculate ROI'}
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-stone-200/90 shadow-2xs">
                <div className="text-xs text-stone-400 font-medium">
                  Free Holiday Boosters
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-2xl font-semibold text-stone-900">
                    {metrics.bankDaysCount + metrics.perkDaysCount}
                  </span>
                  <span className="text-xs text-stone-500">paid days</span>
                </div>
                <div className="mt-2 text-[11px] text-stone-400">
                  {metrics.bankDaysCount} bank · {metrics.perkDaysCount} company
                  perks
                </div>
              </div>
            </div>

            {/* Trip Mix Planner */}
            <section className="bg-white rounded-2xl border border-stone-200/90 p-6 shadow-2xs space-y-5">
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-stone-900 flex items-center gap-2">
                    <Plane className="w-4 h-4 text-emerald-700" />
                    Plan my trip mix
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Tell us how many breaks you want. Short breaks are{' '}
                    {SHORT_TRIP_RANGE[0]}–{SHORT_TRIP_RANGE[1]} days off; long
                    breaks are {longTripDays}–{longTripDays + 4} days. We pick
                    the dates that need the least leave, spaced at least a week
                    apart, within the {metrics.remainingDays} days you have left.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {[
                    { label: 'Short breaks', value: shortTripCount, set: setShortTripCount, added: mixAdded.short },
                    { label: 'Long breaks', value: longTripCount, set: setLongTripCount, added: mixAdded.long },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-xl px-3 py-1.5 text-xs"
                    >
                      <span className="text-stone-600">{row.label}</span>
                      <button
                        type="button"
                        aria-label={`Fewer ${row.label.toLowerCase()}`}
                        onClick={() => row.set(Math.max(0, row.value - 1))}
                        className="w-6 h-6 rounded-md bg-white border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-100"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-4 text-center font-semibold text-stone-900">
                        {row.value}
                      </span>
                      <button
                        type="button"
                        aria-label={`More ${row.label.toLowerCase()}`}
                        onClick={() => row.set(Math.min(8, row.value + 1))}
                        className="w-6 h-6 rounded-md bg-white border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-100"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      {row.added > 0 && (
                        <span className="text-[10px] text-emerald-700">
                          {Math.min(row.added, row.value)} added
                        </span>
                      )}
                    </div>
                  ))}
                  <label className="flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-xl px-3 py-1.5 text-xs text-stone-600">
                    Long break length
                    <select
                      value={longTripDays}
                      onChange={(e) => setLongTripDays(Number(e.target.value))}
                      className="bg-white border border-stone-200 rounded-md px-1.5 py-0.5 text-xs text-stone-800"
                    >
                      {LONG_TRIP_OPTIONS.map((o) => (
                        <option key={o.days} value={o.days}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              {mixPlan.items.length === 0 ? (
                <div className="text-center py-6 text-xs text-stone-500 border border-dashed border-stone-200 rounded-xl">
                  {mixPlan.wantedLong + mixPlan.wantedShort === 0
                    ? 'Your trip mix is complete. Raise a number above for more ideas.'
                    : 'No free windows fit the leave you have left. Try fewer or shorter breaks.'}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {mixPlan.items.map((opp) => (
                      <div
                        key={opp.id}
                        className="rounded-xl border border-stone-200/90 p-4 flex flex-col justify-between gap-3 hover:border-emerald-700/40 transition-all"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                opp.kind === 'long'
                                  ? 'bg-violet-50 text-violet-800'
                                  : 'bg-sky-50 text-sky-800'
                              }`}
                            >
                              {opp.kind === 'long' ? 'Long break' : 'Short break'}
                            </span>
                            <span className="text-[11px] text-stone-400">
                              {opp.ratio}x return
                            </span>
                          </div>
                          <div className="mt-2 text-sm font-semibold text-stone-900">
                            {formatRange(opp.breakStart, opp.breakEnd)} ·{' '}
                            <span className="text-emerald-800">
                              {opp.totalOff} days off
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-stone-500">
                            Book {opp.leaveNeeded} leave{' '}
                            {opp.leaveNeeded === 1 ? 'day' : 'days'} (
                            {formatRange(opp.leaveStart, opp.leaveEnd)})
                            {opp.anchorNames.length > 0
                              ? `. Uses ${opp.anchorNames.join(', ')}.`
                              : '.'}
                          </p>
                        </div>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleDismissSuggestion(opp.id)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            Other dates
                          </button>
                          <button
                            onClick={() => handleApplySuggestion(opp)}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 bg-stone-900 hover:bg-emerald-800 text-white transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-stone-500">
                      Uses {mixPlan.leaveNeeded} of {metrics.remainingDays} days
                      left
                      {mixPlan.missingLong + mixPlan.missingShort > 0 &&
                        ` · could not fit ${[
                          mixPlan.missingLong > 0 &&
                            `${mixPlan.missingLong} long`,
                          mixPlan.missingShort > 0 &&
                            `${mixPlan.missingShort} short`,
                        ]
                          .filter(Boolean)
                          .join(' and ')} break${
                          mixPlan.missingLong + mixPlan.missingShort === 1
                            ? ''
                            : 's'
                        }`}
                    </span>
                    <button
                      onClick={() => mixPlan.items.forEach(handleApplySuggestion)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-800 hover:bg-emerald-900 text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Add all {mixPlan.items.length}
                    </button>
                  </div>
                </>
              )}
            </section>

            {/* Smart Bridge Suggestions */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => setBridgesOpen((open) => !open)}
                    aria-expanded={bridgesOpen}
                    aria-controls="smart-bridges"
                    className="group text-left text-lg font-semibold text-stone-900 flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-emerald-700" />
                    <span>Smart Bridge Opportunities for {year}</span>
                    {visibleSuggestions.length > 0 && (
                      <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[11px] font-semibold rounded-full">
                        {visibleSuggestions.length}
                      </span>
                    )}
                    <ChevronDown
                      className={`w-4 h-4 text-stone-400 group-hover:text-stone-700 transition-transform ${
                        bridgesOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Ranked by efficiency—book the suggested leave days around{' '}
                    {countryConfig.name} bank holidays
                    {lastFridayOff || firstFridayOff
                      ? ' & your Friday perks'
                      : ''}{' '}
                    to maximise consecutive time away.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  {bridgesOpen && (
                  <label className="text-xs font-medium text-stone-700 flex items-center gap-1.5 bg-white border border-stone-200 px-3 py-1.5 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={suggestExtensions}
                      onChange={(e) => setSuggestExtensions(e.target.checked)}
                      className="w-3.5 h-3.5 accent-emerald-800"
                    />
                    Suggest extensions
                  </label>
                  )}
                  <button
                    onClick={handleDownloadPlan}
                    className="text-xs font-medium text-stone-700 hover:text-stone-950 flex items-center gap-1 bg-white border border-stone-200 px-3 py-1.5 rounded-lg"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Download plan (HTML)
                  </button>
                  <button
                    onClick={() => setActiveTab('budget')}
                    className="text-xs font-medium text-emerald-800 hover:text-emerald-950 flex items-center gap-1 bg-emerald-50 px-3 py-1.5 rounded-lg"
                  >
                    <span>Estimate Trip Budgets</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {!bridgesOpen ? null : visibleSuggestions.length === 0 ? (
                <div id="smart-bridges" className="bg-white border border-stone-200 rounded-2xl p-8 text-center">
                  <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto mb-2" />
                  <div className="text-sm font-medium text-stone-900">
                    All prime bridge windows are already covered!
                  </div>
                  <p className="text-xs text-stone-500 mt-1">
                    You’ve already booked around the best bank holiday clusters
                    for {year}.
                  </p>
                </div>
              ) : (
                <div id="smart-bridges" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visibleSuggestions.map((opp) => {
                    const canAfford = metrics.remainingDays >= opp.leaveNeeded;
                    const isExtension = opp.extendsTrips?.length > 0;
                    const prev = opp.previous;
                    return (
                      <div
                        key={opp.id}
                        className={`rounded-2xl border p-5 shadow-2xs flex flex-col justify-between transition-all ${
                          isExtension
                            ? 'bg-amber-50/40 border-amber-300/70 hover:border-amber-500/70'
                            : 'bg-white border-stone-200/90 hover:border-emerald-700/40'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            {isExtension ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-900">
                                <ArrowRight className="w-3 h-3" />
                                Extension
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800">
                                <TrendingUp className="w-3 h-3" />
                                {opp.ratio}x Return
                              </span>
                            )}
                            <span className="text-xs font-medium text-stone-400">
                              {formatRange(opp.breakStart, opp.breakEnd)}
                            </span>
                          </div>

                          {isExtension ? (
                            <>
                              <h3 className="mt-3 text-base font-semibold text-stone-900">
                                Extend {opp.extendsTrips.join(' + ')}
                              </h3>
                              <p className="mt-0.5 text-xs text-stone-600">
                                Add {opp.leaveNeeded} more leave{' '}
                                {opp.leaveNeeded === 1 ? 'day' : 'days'} →{' '}
                                <span className="font-semibold text-emerald-800">
                                  +{prev.extraDays}{' '}
                                  {prev.extraDays === 1 ? 'day' : 'days'} off
                                </span>{' '}
                                ({prev.extraRatio}x on the extra leave)
                              </p>
                              <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs">
                                <div className="rounded-lg bg-white border border-stone-200 px-2.5 py-2">
                                  <div className="text-[10px] uppercase tracking-wider text-stone-400">
                                    Now
                                  </div>
                                  <div className="font-semibold text-stone-700">
                                    {prev.ratio != null ? `${prev.ratio}x` : 'No leave'}
                                  </div>
                                  <div className="text-[11px] text-stone-500">
                                    {prev.leave}d leave → {prev.totalOff}d off
                                  </div>
                                </div>
                                <ArrowRight className="w-3.5 h-3.5 text-stone-400" />
                                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-2">
                                  <div className="text-[10px] uppercase tracking-wider text-emerald-700">
                                    Extended
                                  </div>
                                  <div className="font-semibold text-emerald-800">
                                    {opp.ratio}x
                                  </div>
                                  <div className="text-[11px] text-emerald-800/80">
                                    {prev.leave + opp.leaveNeeded}d leave → {opp.totalOff}d off
                                  </div>
                                </div>
                              </div>
                              <p className="mt-2.5 text-xs text-stone-500 leading-relaxed">
                                Take{' '}
                                <span className="font-medium text-stone-700">
                                  {formatRange(opp.leaveStart, opp.leaveEnd)}
                                </span>{' '}
                                off as well
                                {opp.anchorNames.length > 0
                                  ? ` to reach ${opp.anchorNames.join(' + ')}`
                                  : ''}
                                . Full break{' '}
                                {formatRange(opp.breakStart, opp.breakEnd)}.
                              </p>
                            </>
                          ) : (
                            <>
                              <h3 className="mt-3 text-base font-semibold text-stone-900">
                                Book {opp.leaveNeeded}{' '}
                                {opp.leaveNeeded === 1 ? 'day' : 'days'} → Get{' '}
                                <span className="text-emerald-800">
                                  {opp.totalOff} days off
                                </span>
                              </h3>
                              <p className="mt-1.5 text-xs text-stone-500 leading-relaxed">
                                Take{' '}
                                <span className="font-medium text-stone-700">
                                  {formatRange(opp.leaveStart, opp.leaveEnd)}
                                </span>{' '}
                                off to bridge{' '}
                                <span className="text-stone-700">
                                  {opp.anchorNames.join(' + ')}
                                </span>{' '}
                                with adjacent weekends.
                              </p>
                            </>
                          )}
                        </div>

                        <div className="mt-5 pt-3.5 border-t border-stone-100 flex items-center justify-between">
                          <span className="text-[11px] text-stone-400">
                            Uses {opp.leaveNeeded}d of {metrics.remainingDays}d
                            left
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleDismissSuggestion(opp.id)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              onClick={() => handleApplySuggestion(opp)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                                canAfford
                                  ? 'bg-stone-900 hover:bg-emerald-800 text-white'
                                  : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                              }`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>
                                {opp.extendsTrips?.length
                                  ? 'Extend break'
                                  : 'Add Break'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Active Planned Breaks Strip */}
            {tripsThisYear.length > 0 && (
              <section className="bg-white rounded-2xl border border-stone-200/90 p-5 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                    Your {year} Lineup ({tripsThisYear.length} breaks)
                  </h3>
                  <button
                    onClick={() => setActiveTab('setup')}
                    className="text-xs text-stone-500 hover:text-stone-900"
                  >
                    + Add custom dates
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {tripsThisYear.map((trip) => {
                    const span = calculateFullBreakSpan(trip);
                    const cost = calculateTripLeaveCost(trip);
                    return (
                      <div
                        key={trip.id}
                        className="inline-flex items-center gap-2 bg-stone-50 border border-stone-200/90 px-3 py-1.5 rounded-xl text-xs"
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            trip.category === 'wedding'
                              ? 'bg-rose-500'
                              : 'bg-emerald-600'
                          }`}
                        />
                        <span className="font-medium text-stone-800">
                          {trip.title}
                        </span>
                        <span className="text-stone-400">
                          ({formatRange(span.start, span.end)} · {cost}d leave →{' '}
                          {span.totalDays}d off)
                        </span>
                        <button
                          onClick={() => handleRemoveTrip(trip.id)}
                          className="text-stone-400 hover:text-rose-600 ml-0.5"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 12-Month Visual Year Heatmap */}
            <section className="bg-white rounded-2xl border border-stone-200/90 p-6 shadow-2xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-stone-900">
                    {year} Year-at-a-Glance
                  </h3>
                  <p className="text-xs text-stone-500">
                    Booked holidays are one continuous stretch. Each day still
                    shows whether it is leave, a bank holiday, a company
                    benefit, or a weekend. Hover a day for the period. December
                    breaks also include 1–7 January.
                  </p>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-600">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700"></span>
                    Leave
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-200 ring-1 ring-emerald-700"></span>
                    Holiday stretch
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-400"></span>
                    Bank Holiday
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-sky-400"></span>
                    Company benefit
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-stone-200"></span>
                    Weekend
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-rose-300"></span>
                    Home engagement
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-violet-400"></span>
                    Suggested leave
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-stone-500">
                Click a day to mark it as a holiday or a day at home. A wellbeing
                Friday inside a holiday stays blue and does not use leave.
              </p>
              {dayMenu && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
                  <span className="text-xs font-medium text-stone-800">
                    {formatReadableDate(dayMenu)}
                  </span>
                  <button
                    type="button"
                    onClick={() => assignCalendarDay(dayMenu, 'holiday')}
                    className="text-xs px-2.5 py-1 rounded-lg bg-emerald-800 text-white"
                  >
                    Holiday
                  </button>
                  <button
                    type="button"
                    onClick={() => assignCalendarDay(dayMenu, 'engagement')}
                    className="text-xs px-2.5 py-1 rounded-lg bg-rose-400 text-stone-950"
                  >
                    Day at home
                  </button>
                  <button
                    type="button"
                    onClick={() => assignCalendarDay(dayMenu, 'clear')}
                    className="text-xs px-2.5 py-1 rounded-lg border border-stone-300 text-stone-600"
                  >
                    Clear
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                {Array.from({ length: 13 }).map((_, monthIdx) => {
                  const isJanuaryEdge = monthIdx === 12;
                  const calYear = isJanuaryEdge ? year + 1 : year;
                  const calMonth = isJanuaryEdge ? 0 : monthIdx;
                  const monthName = isJanuaryEdge
                    ? `1–7 January ${year + 1}`
                    : new Date(Date.UTC(year, monthIdx, 1)).toLocaleString(
                        'en-GB',
                        { month: 'long', timeZone: 'UTC' }
                      );

                  const firstDayDow = new Date(
                    Date.UTC(calYear, calMonth, 1)
                  ).getUTCDay();
                  // Convert Sunday=0..Saturday=6 to Monday=0..Sunday=6
                  const leadingBlanks = (firstDayDow + 6) % 7;
                  const daysInMonth = isJanuaryEdge
                    ? 7
                    : new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();

                  return (
                    <div
                      key={monthIdx}
                      className="p-3 rounded-xl bg-stone-50/70 border border-stone-100"
                    >
                      <div className="text-xs font-semibold text-stone-800 mb-2">
                        {monthName}
                      </div>
                      <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-stone-400 mb-1">
                        <span>M</span>
                        <span>T</span>
                        <span>W</span>
                        <span>T</span>
                        <span>F</span>
                        <span>S</span>
                        <span>S</span>
                      </div>
                      <div className="grid grid-cols-7 gap-y-1 text-center text-[11px]">
                        {Array.from({ length: leadingBlanks }).map((__, b) => (
                          <span key={`blank-${b}`} />
                        ))}
                        {Array.from({ length: daysInMonth }).map((__, dIdx) => {
                          const dayNum = dIdx + 1;
                          const dateStr = `${calYear}-${String(
                            calMonth + 1
                          ).padStart(2, '0')}-${String(dayNum).padStart(
                            2,
                            '0'
                          )}`;
                          const info = calendarData.dayMap.get(dateStr);
                          const covered = breakCoverage.get(dateStr);

                          let cellStyle = 'text-stone-600 hover:bg-stone-200/60 mx-0.5 rounded-md';
                          let tooltip = formatReadableDate(dateStr);
                          let mark = '';

                          if (info?.engagement) {
                            cellStyle =
                              'bg-rose-300 text-stone-950 font-semibold mx-0.5 rounded-md';
                            tooltip = `${formatReadableDate(dateStr)}: Day at home · ${info.engagement.title}`;
                            mark = 'H';
                          } else if (covered) {
                            const prev = breakCoverage.get(addDays(dateStr, -1));
                            const next = breakCoverage.get(addDays(dateStr, 1));
                            const continuesLeft =
                              prev?.trip.id === covered.trip.id &&
                              (dIdx + leadingBlanks) % 7 !== 0;
                            const continuesRight =
                              next?.trip.id === covered.trip.id &&
                              (dIdx + leadingBlanks) % 7 !== 6;
                            const edge = continuesLeft
                              ? continuesRight
                                ? 'rounded-none'
                                : 'rounded-r-md'
                              : continuesRight
                                ? 'rounded-l-md'
                                : 'rounded-md';
                            const period = formatRange(
                              covered.span.start,
                              covered.span.end
                            );
                            tooltip = `${period} · ${covered.trip.title} · ${covered.dayLabel}`;
                            if (covered.dayKind === 'leave') {
                              cellStyle = `bg-emerald-700 text-white font-semibold ${edge}`;
                              mark = 'L';
                            } else if (covered.dayKind === 'bank') {
                              cellStyle = `bg-amber-400 text-stone-950 font-semibold ring-1 ring-inset ring-emerald-800 ${edge}`;
                              mark = 'B';
                            } else if (covered.dayKind === 'perk') {
                              cellStyle = `bg-sky-400 text-stone-950 font-semibold ring-1 ring-inset ring-emerald-800 ${edge}`;
                              mark = 'C';
                            } else {
                              cellStyle = `bg-emerald-200 text-emerald-950 font-medium ${edge}`;
                              mark = 'W';
                            }
                          } else if (info?.status === 'bank') {
                            cellStyle =
                              'bg-amber-400 text-stone-950 font-semibold mx-0.5 rounded-md';
                            tooltip = `${formatReadableDate(dateStr)}: ${info.bankHolidayName}`;
                          } else if (info?.status === 'perk') {
                            cellStyle =
                              'bg-sky-400 text-stone-950 font-semibold mx-0.5 rounded-md';
                            tooltip = `${formatReadableDate(dateStr)}: ${info.perkName}`;
                          } else if (info?.status === 'engaged') {
                            cellStyle =
                              'bg-rose-300 text-stone-950 font-semibold mx-0.5 rounded-md';
                            tooltip = `${formatReadableDate(dateStr)}: Home engagement · ${info.engagement?.title || 'Stay home'}`;
                            mark = 'H';
                          } else if (info?.status === 'weekend') {
                            cellStyle = 'bg-stone-200/70 text-stone-400 mx-0.5 rounded-md';
                          } else if (
                            suggestedLeave.has(dateStr) &&
                            info?.status === 'work'
                          ) {
                            cellStyle =
                              'bg-violet-400 text-stone-950 font-semibold mx-0.5 rounded-md';
                            tooltip = `${formatReadableDate(dateStr)}: Suggested leave`;
                            mark = 'S';
                          }

                          if (dayMenu === dateStr) {
                            cellStyle += ' ring-2 ring-stone-900';
                          }

                          return (
                            <button
                              type="button"
                              key={dateStr}
                              title={tooltip}
                              onClick={() =>
                                setDayMenu((current) =>
                                  current === dateStr ? null : dateStr
                                )
                              }
                              className={`h-7 flex flex-col items-center justify-center leading-none transition-colors cursor-pointer ${cellStyle}`}
                            >
                              <span>{dayNum}</span>
                              {mark && (
                                <span className="text-[8px] opacity-80">{mark}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: ROUGH TRIP BUDGETER PAGE                              */}
        {/* ============================================================ */}
        {activeTab === 'budget' && (
          <div className="space-y-8 animate-fadeIn">
            {/* Header & Controls */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
                  Rough Holiday Budget
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-stone-500">
                  Ballpark estimates across flights/trains, stays, and daily
                  spending for each of your {year} breaks.
                </p>
              </div>

              {/* Tier & Travellers Switcher */}
              <div className="flex flex-wrap items-center gap-3">
                {/* Travellers */}
                <div className="flex items-center bg-white border border-stone-200 rounded-xl px-3 py-1.5 text-xs gap-2">
                  <span className="text-stone-500">Travellers:</span>
                  {[1, 2, 4].map((num) => (
                    <button
                      key={num}
                      onClick={() => setTravellers(num)}
                      className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                        travellers === num
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      {num === 4 ? 'Family (4)' : `${num}`}
                    </button>
                  ))}
                </div>

                {/* Comfort Tier */}
                <div className="flex items-center bg-stone-200/70 p-1 rounded-xl text-xs">
                  {[
                    { id: 'cheap', label: 'Cheap' },
                    { id: 'comfort', label: 'Comfort' },
                    { id: 'luxury', label: 'Luxury' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTier(t.id)}
                      className={`px-3.5 py-1.5 rounded-lg font-medium transition-all ${
                        selectedTier === t.id
                          ? 'bg-white text-stone-900 shadow-xs'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-2 bg-white border border-stone-200 rounded-xl px-3 py-1.5 text-xs text-stone-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeFood}
                    onChange={(e) => setIncludeFood(e.target.checked)}
                    className="w-3.5 h-3.5 accent-emerald-800"
                  />
                  Add food and activities
                </label>
              </div>
            </div>

            {/* 3 Tier Comparison Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  id: 'cheap',
                  name: 'Cheap & Cheerful',
                  desc: 'Budget airlines, hostels/Airbnbs, street food & self-catering.',
                  total: budgetBreakdown.totals.cheap,
                },
                {
                  id: 'comfort',
                  name: 'Comfort',
                  desc: 'Direct flights, 4-star boutique hotels, casual dining & activities.',
                  total: budgetBreakdown.totals.comfort,
                },
                {
                  id: 'luxury',
                  name: 'Luxury',
                  desc: 'Flexible flights, 5-star resorts/villas, fine dining & private transfers.',
                  total: budgetBreakdown.totals.luxury,
                },
              ].map((tier) => {
                const isSelected = selectedTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    onClick={() => setSelectedTier(tier.id)}
                    className={`text-left p-5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-stone-900 text-white border-stone-900 shadow-md'
                        : 'bg-white text-stone-900 border-stone-200/90 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-semibold uppercase tracking-wider ${
                          isSelected ? 'text-emerald-400' : 'text-stone-400'
                        }`}
                      >
                        {tier.name}
                      </span>
                      {isSelected && (
                        <Check className="w-4 h-4 text-emerald-400" />
                      )}
                    </div>
                    <div className="mt-2 text-3xl font-semibold">
                      {currency}
                      {tier.total.toLocaleString()}
                    </div>
                    <p
                      className={`mt-2 text-xs leading-relaxed ${
                        isSelected ? 'text-stone-300' : 'text-stone-500'
                      }`}
                    >
                      {tier.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Per-Holiday Breakdown */}
            {budgetBreakdown.items.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center space-y-3">
                <p className="text-sm text-stone-600">
                  No holidays in your plan yet to estimate.
                </p>
                <button
                  onClick={() => setActiveTab('optimise')}
                  className="px-4 py-2 bg-emerald-800 text-white text-xs font-medium rounded-xl"
                >
                  Pick Optimised Holidays
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
                  Trip-by-Trip Estimate ({selectedTier.toUpperCase()} TIER)
                </h2>

                {budgetBreakdown.items.map(({ trip, span, nights, destination, ...tiers }) => {
                  const activeCost = tiers[selectedTier];
                  return (
                    <div
                      key={trip.id}
                      className="bg-white rounded-2xl border border-stone-200/90 p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-stone-900">
                            {trip.title}
                          </h3>
                          <span className="text-xs px-2 py-0.5 rounded-md bg-stone-100 text-stone-600">
                            {formatRange(span.start, span.end)} ({span.totalDays}{' '}
                            days / {nights} nights)
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800">
                            {destination.name}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-xs text-stone-400">Country:</span>
                          <select
                            value={trip.destination || 'UK'}
                            onChange={(e) =>
                              setPlannedTrips((prev) =>
                                prev.map((t) =>
                                  t.id === trip.id
                                    ? { ...t, destination: e.target.value }
                                    : t
                                )
                              )
                            }
                            className="text-[11px] bg-white border border-stone-200 rounded-md px-2 py-0.5 text-stone-700"
                          >
                            {DESTINATIONS.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Trip Distance Selector */}
                        <div className="flex items-center gap-2 pt-1">
                          <span className="text-xs text-stone-400">
                            Trip type:
                          </span>
                          {[
                            { id: 'home', label: 'Stay at home' },
                            { id: 'staycation', label: 'Staycation' },
                            { id: 'short', label: 'Short-Haul' },
                            { id: 'long', label: 'Long-Haul' },
                          ].map((dist) => (
                            <button
                              key={dist.id}
                              onClick={() =>
                                setPlannedTrips((prev) =>
                                  prev.map((t) =>
                                    t.id === trip.id
                                      ? { ...t, tripType: dist.id }
                                      : t
                                  )
                                )
                              }
                              className={`text-[11px] px-2 py-0.5 rounded-md border transition-colors ${
                                (trip.tripType || 'short') === dist.id
                                  ? 'bg-emerald-50 border-emerald-700/30 text-emerald-800 font-medium'
                                  : 'bg-white border-stone-200 text-stone-500 hover:text-stone-800'
                              }`}
                            >
                              {dist.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Cost Components */}
                      <div className="flex flex-wrap items-end gap-4 sm:gap-6 border-t lg:border-t-0 pt-3 lg:pt-0 border-stone-100">
                        {[
                          {
                            key: 'transport',
                            label: 'Travel',
                            custom: activeCost.customTransport,
                            suggested: activeCost.suggestedTransport,
                          },
                          {
                            key: 'accommodation',
                            label: `Stay (${nights}n)`,
                            custom: activeCost.customAccommodation,
                            suggested: activeCost.suggestedAccommodation,
                          },
                        ].map((field) => (
                          <label key={field.key} className="text-xs">
                            <div className="text-stone-400">{field.label}</div>
                            <div className="mt-0.5 flex items-center gap-1">
                              <span className="text-stone-500">{currency}</span>
                              <input
                                type="number"
                                min="0"
                                value={
                                  budgetQuotes[trip.id]?.[field.key] ??
                                  field.suggested
                                }
                                onChange={(e) => {
                                  const next = e.target.value;
                                  setBudgetQuotes((prev) => {
                                    const current = { ...(prev[trip.id] || {}) };
                                    if (
                                      next === '' ||
                                      Number(next) === field.suggested
                                    ) {
                                      delete current[field.key];
                                    } else {
                                      current[field.key] = next;
                                    }
                                    const copy = { ...prev };
                                    if (Object.keys(current).length === 0) {
                                      delete copy[trip.id];
                                    } else {
                                      copy[trip.id] = current;
                                    }
                                    return copy;
                                  });
                                }}
                                className="w-24 bg-stone-50 border border-stone-200 rounded-md px-2 py-1 text-sm font-medium text-stone-800"
                              />
                            </div>
                            <div className="mt-1 h-4 text-[10px] text-stone-400">
                              {field.custom ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBudgetQuotes((prev) => {
                                      const current = {
                                        ...(prev[trip.id] || {}),
                                      };
                                      delete current[field.key];
                                      const copy = { ...prev };
                                      if (Object.keys(current).length === 0) {
                                        delete copy[trip.id];
                                      } else {
                                        copy[trip.id] = current;
                                      }
                                      return copy;
                                    })
                                  }
                                  className="text-emerald-800 hover:underline"
                                >
                                  Reset to {currency}
                                  {field.suggested.toLocaleString()}
                                </button>
                              ) : (
                                'Suggested'
                              )}
                            </div>
                          </label>
                        ))}
                        <div className="text-xs">
                          <div className="text-stone-400">Food & Fun</div>
                          <div className="font-medium text-stone-700 mt-0.5">
                            {currency}
                            {activeCost.foodAndActivities.toLocaleString()}
                          </div>
                        </div>
                        <div className="pl-2 sm:pl-4 border-l border-stone-200 text-right">
                          <div className="text-[11px] text-stone-400">
                            Est. Total
                          </div>
                          <div className="text-lg font-semibold text-emerald-800">
                            {currency}
                            {activeCost.total.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}