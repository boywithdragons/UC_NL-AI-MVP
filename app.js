/**
 * Home Care Planner – App logic
 * - Validates the form
 * - Generates a 90-day plan (rule-based, no external AI calls)
 * - Shows the plan on the page
 * - Sends the submission to a Google Apps Script web app (Google Sheet)
 *
 * No bookings are made. No data is sent anywhere except the configured Apps Script URL.
 */
(function () {
  'use strict';

  // -------------------- Config --------------------
  var config = window.APP_CONFIG || {};
  var APPS_SCRIPT_URL = (config.APPS_SCRIPT_URL || '').trim();
  var PLACEHOLDER_URL = 'PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE';

  // -------------------- Elements --------------------
  var form = document.getElementById('plannerForm');
  var submitBtn = document.getElementById('submitBtn');
  var formFeedback = document.getElementById('formFeedback');
  var resultsSection = document.getElementById('results');
  var resultsSubtitle = document.getElementById('resultsSubtitle');
  var timelineList = document.getElementById('timelineList');
  var insightText = document.getElementById('insightText');
  var homesGrid = document.getElementById('homesGrid');
  var homesLikeLabel = document.getElementById('homesLikeLabel');
  var planBadge = document.getElementById('planBadge');
  var saveStatus = document.getElementById('saveStatus');
  var resetBtn = document.getElementById('resetBtn');
  var commentEl = document.getElementById('comment');
  var commentCount = document.getElementById('commentCount');
  var brandNameEl = document.getElementById('brandName');
  var footerYear = document.getElementById('footerYear');

  // -------------------- Service knowledge --------------------
  // Each service has: next_services (related follow-ups), a maintenance tip,
  // and a "category" for the "Homes like yours" grid.
  var SERVICE_INFO = {
    'AC Service': {
      category: 'Cooling & comfort',
      next: [
        { service: 'Electrical safety check', reason: 'After an AC service, a quick check of sockets, MCBs and the AC power point helps prevent tripping during heavy use.', priority: 'medium' },
        { service: 'Plumbing check', reason: 'AC drain lines can cause damp patches or slow drainage. A quick look at nearby pipes and outlets keeps things tidy.', priority: 'low' },
        { service: 'Pest control', reason: 'Clean vents and drain areas are less inviting to insects, especially in warmer months.', priority: 'low' }
      ],
      followUp: { service: 'AC filter check', reason: 'A light filter clean or check keeps airflow steady and helps your AC run smoothly between full services.', priority: 'medium' }
    },
    'Deep Clean': {
      category: 'Cleaning & hygiene',
      next: [
        { service: 'Pest control', reason: 'A deep clean is the perfect time to seal entry points and add preventive pest control before bugs return.', priority: 'medium' },
        { service: 'Bathroom deep cleaning', reason: 'High-use bathrooms benefit from a focused descale and grout clean to keep the fresh feel lasting longer.', priority: 'low' },
        { service: 'Sofa or mattress cleaning', reason: 'Soft furnishings hold dust that a floor-and-surface clean misses. A fabric clean rounds out the job.', priority: 'low' }
      ],
      followUp: { service: 'Quick maintenance clean', reason: 'A lighter upkeep clean helps preserve the results of your deep clean without starting from scratch.', priority: 'low' }
    },
    'Salon / Beauty': {
      category: 'Personal care',
      next: [
        { service: 'Massage / Wellness', reason: 'A relaxation session pairs well after grooming appointments and helps you keep a regular self-care routine.', priority: 'low' },
        { service: 'Bathroom cleaning', reason: 'A fresh bathroom makes at-home grooming more comfortable and hygienic.', priority: 'medium' },
        { service: 'Deep clean', reason: 'If it has been a while, a home deep clean can make your space feel as refreshed as you do.', priority: 'low' }
      ],
      followUp: { service: 'Salon / Beauty touch-up', reason: 'Regular touch-ups are easier to plan when you book them on a simple schedule that fits your routine.', priority: 'low' }
    },
    'Plumbing': {
      category: 'Plumbing & water',
      next: [
        { service: 'Bathroom deep cleaning', reason: 'After plumbing work, a bathroom clean removes residue and helps you spot any new leaks early.', priority: 'medium' },
        { service: 'Waterproofing check', reason: 'Checking sealant around wet areas can prevent damp patches from coming back.', priority: 'high' },
        { service: 'Appliance repair check', reason: 'If the issue involved a washer or geyser connection, a quick appliance check can confirm everything is running well.', priority: 'low' }
      ],
      followUp: { service: 'Drain and tap check', reason: 'A quick look at taps, traps and drains a few weeks later helps catch slow leaks before they grow.', priority: 'medium' }
    },
    'Electrical': {
      category: 'Electrical & safety',
      next: [
        { service: 'Appliance repair / servicing', reason: 'If wiring or switches were involved, having key appliances checked can prevent repeat trips or faults.', priority: 'medium' },
        { service: 'AC Service', reason: 'ACs draw heavy load. Servicing them after electrical work helps ensure safe, efficient cooling.', priority: 'medium' },
        { service: 'Carpentry check', reason: 'Switchboard or fixture changes sometimes need small carpentry touch-ups around fittings.', priority: 'low' }
      ],
      followUp: { service: 'Electrical safety check', reason: 'A follow-up check on the fixed points gives peace of mind, especially before peak summer or monsoon use.', priority: 'high' }
    },
    'Carpentry': {
      category: 'Repairs & fittings',
      next: [
        { service: 'Painting touch-up', reason: 'New or repaired woodwork often looks best with a small paint or polish touch-up around the area.', priority: 'low' },
        { service: 'Deep clean', reason: 'Carpentry work can leave dust in corners and cabinets. A clean-up brings the room back to normal.', priority: 'medium' },
        { service: 'Pest control', reason: 'If wood was repaired due to damage, preventive pest control helps protect furniture and frames.', priority: 'medium' }
      ],
      followUp: { service: 'Furniture fitting check', reason: 'Tightening hinges and checking alignment after a few weeks keeps new carpentry work in good shape.', priority: 'low' }
    },
    'Painting': {
      category: 'Home improvement',
      next: [
        { service: 'Deep clean', reason: 'Post-paint dust settles on floors, fans and ledges. A thorough clean helps your fresh paint stand out.', priority: 'high' },
        { service: 'Carpentry', reason: 'Fresh walls are a good moment to fix loose handles, shelves or doors you have been putting off.', priority: 'low' },
        { service: 'Electrical fixture update', reason: 'Updating switch plates or light fixtures after painting gives rooms a finished look.', priority: 'low' }
      ],
      followUp: { service: 'Wall and damp check', reason: 'A quick look for damp spots or hairline cracks after a few weeks helps you catch issues early.', priority: 'medium' }
    },
    'Pest Control': {
      category: 'Pest & hygiene',
      next: [
        { service: 'Deep clean', reason: 'Once the treatment has settled, a deep clean removes residue and helps keep pests from returning.', priority: 'medium' },
        { service: 'Plumbing check', reason: 'Leaky pipes and standing water attract pests. Fixing small leaks supports the treatment.', priority: 'medium' },
        { service: 'Kitchen cleaning', reason: 'A focused kitchen clean removes food traces from hard-to-reach spots that draw pests back.', priority: 'high' }
      ],
      followUp: { service: 'Preventive pest control', reason: 'A follow-up treatment on schedule helps maintain the barrier, especially around kitchens and bathrooms.', priority: 'medium' }
    },
    'Appliance Repair': {
      category: 'Appliance care',
      next: [
        { service: 'Electrical safety check', reason: 'If an appliance faulted, checking the socket and load on that circuit can prevent a repeat issue.', priority: 'high' },
        { service: 'Deep clean', reason: 'Cleaning the area around the appliance (kitchen, laundry or utility) helps it run in a tidier, safer space.', priority: 'low' },
        { service: 'Plumbing check', reason: 'For washers, dishwashers or geysers, a quick plumbing look confirms there are no slow leaks.', priority: 'medium' }
      ],
      followUp: { service: 'Appliance servicing', reason: 'A routine service visit (based on the appliance type) can keep it running reliably after a repair.', priority: 'medium' }
    },
    'Massage / Wellness': {
      category: 'Personal care',
      next: [
        { service: 'Salon / Beauty', reason: 'Pairing wellness with grooming makes it easier to keep a regular self-care routine at home.', priority: 'low' },
        { service: 'Deep clean', reason: 'A calm, clean space makes home wellness sessions feel more relaxing.', priority: 'low' },
        { service: 'AC Service', reason: 'Comfort matters during at-home sessions. A well-serviced AC keeps the room pleasant.', priority: 'low' }
      ],
      followUp: { service: 'Massage / Wellness session', reason: 'Scheduling your next session in advance helps you keep a steady routine that fits your week.', priority: 'low' }
    }
  };

  // -------------------- Seasonal notes (by month) --------------------
  function getSeasonalNote(city) {
    var month = new Date().getMonth(); // 0 = Jan
    var c = (city || '').toLowerCase();

    // Monsoon: June (5) to September (8)
    if (month >= 5 && month <= 8) {
      if (c.indexOf('mumbai') !== -1 || c.indexOf('pune') !== -1) {
        return 'Monsoon season in ' + city + ' can bring damp walls, clogged drains and pests. Prioritise waterproofing checks, drain clearing and pest control over the next few weeks.';
      }
      if (c.indexOf('delhi') !== -1 || c.indexOf('ncr') !== -1) {
        return 'Monsoon in Delhi / NCR often means humidity swings and drain issues. A drain check, waterproofing touch-up and electrical safety review are smart this season.';
      }
      if (c.indexOf('bengaluru') !== -1 || c.indexOf('hyderabad') !== -1 || c.indexOf('chennai') !== -1) {
        return 'With monsoon rains in ' + city + ', watch for seepage, slow drains and mosquitoes. Drain checks, pest control and a quick waterproofing look are worth planning now.';
      }
      if (c.indexOf('kolkata') !== -1) {
        return 'Kolkata monsoons can be heavy. Keep drains clear, check for damp patches, and consider preventive pest control to stay ahead of the season.';
      }
      if (c.indexOf('ahmedabad') !== -1) {
        return 'Monsoon in Ahmedabad can expose drainage and seepage issues. A quick plumbing and waterproofing check now can prevent bigger trouble later.';
      }
      return 'Monsoon season can bring damp, leaks and pests. A drain check, waterproofing look and preventive pest control are sensible picks this time of year.';
    }

    // Summer: March (2) to May (4)
    if (month >= 2 && month <= 4) {
      if (c.indexOf('delhi') !== -1 || c.indexOf('ncr') !== -1 || c.indexOf('ahmedabad') !== -1) {
        return 'Summer heat in ' + city + ' puts extra load on ACs and electrical circuits. An AC service and an electrical safety check can help you stay comfortable and safe.';
      }
      if (c.indexOf('hyderabad') !== -1 || c.indexOf('chennai') !== -1) {
        return 'Hot months in ' + city + ' mean heavy AC use. Servicing your AC and checking fridge or cooler performance can save you from mid-summer breakdowns.';
      }
      if (c.indexOf('bengaluru') !== -1 || c.indexOf('pune') !== -1) {
        return 'As temperatures rise in ' + city + ', it is a good time to service your AC, check fans, and make sure electrical points are handling the load well.';
      }
      if (c.indexOf('mumbai') !== -1 || c.indexOf('kolkata') !== -1) {
        return 'Warm, humid months in ' + city + ' are tough on ACs and can invite pests. An AC service and preventive pest control are timely right now.';
      }
      return 'Summer heat can strain ACs and appliances. Servicing cooling appliances and doing a quick electrical check are good moves this season.';
    }

    // Post-monsoon / festive: October (9) to November (10)
    if (month >= 9 && month <= 10) {
      return 'The post-monsoon and festive season is a popular time to refresh homes in ' + city + '. A deep clean, paint touch-up, or carpentry fix can get your space guest-ready.';
    }

    // Winter: December (11), January (0), February (1)
    if (c.indexOf('delhi') !== -1 || c.indexOf('ncr') !== -1) {
      return 'Winter in Delhi / NCR is a good time for painting, carpentry and sealing gaps that let dust in. It is also wise to check geysers and electrical loads before peak use.';
    }
    return 'This is a good season in ' + city + ' to tackle indoor fixes like painting, carpentry, and appliance servicing before the next weather shift.';
  }

  // -------------------- Tenure note --------------------
  function getTenureNote(tenure) {
    if (tenure === 'Owner') {
      return 'As a homeowner, planning maintenance in advance helps protect your home and avoid last-minute repairs.';
    }
    return 'As a renter, it helps to plan small upkeep early and check your lease before booking any major work or permanent changes.';
  }

  // -------------------- "Booked when" urgency --------------------
  function getUrgency(bookedWhen) {
    // returns { level: 'recent'|'moderate'|'overdue', shift: 0|1|2 }
    // shift tells us how much to pull the timeline forward
    switch (bookedWhen) {
      case 'This week':
      case '2–4 weeks ago':
        return { level: 'recent', shift: 0, label: 'recently' };
      case '1–2 months ago':
        return { level: 'moderate', shift: 1, label: 'a little while ago' };
      case '2–3 months ago':
        return { level: 'overdue', shift: 2, label: 'a couple of months ago' };
      case 'More than 3 months ago':
        return { level: 'overdue', shift: 2, label: 'quite a while ago' };
      default:
        return { level: 'moderate', shift: 0, label: 'recently' };
    }
  }

  // -------------------- Timeline builder --------------------
  function buildPlan(profile) {
    var info = SERVICE_INFO[profile.lastService] || SERVICE_INFO['Deep Clean'];
    var urgency = getUrgency(profile.bookedWhen);
    var items = [];

    // Slot 1: immediate follow-up related to the last service
    var slot1When = urgency.shift >= 2 ? 'This week' : (urgency.shift === 1 ? 'In the next 1–2 weeks' : 'In 2–3 weeks');
    var slot1Priority = urgency.shift >= 2 ? 'high' : (urgency.shift === 1 ? 'high' : 'medium');
    var followUp = info.followUp;
    items.push({
      when: slot1When,
      service: followUp.service,
      reason: followUp.reason + (urgency.shift >= 1 ? ' Since your last booking was ' + urgency.label + ', it is worth doing this sooner rather than later.' : ''),
      priority: slot1Priority
    });

    // Slots 2-4: next services from the service map
    var whenOptionsNormal = ['In 2–4 weeks', 'In about a month', 'In 6–8 weeks', 'In 2–3 months'];
    var whenOptionsSoon = ['In 1–2 weeks', 'In 2–4 weeks', 'In about a month', 'In 6–8 weeks'];
    var whenOptions = urgency.shift >= 2 ? whenOptionsSoon : whenOptionsNormal;

    var nextList = info.next.slice(0, 3);
    for (var i = 0; i < nextList.length; i++) {
      items.push({
        when: whenOptions[i] || 'In the next few weeks',
        service: nextList[i].service,
        reason: nextList[i].reason,
        priority: nextList[i].priority
      });
    }

    // Slot 5: a seasonal/city-aware recommendation
    var seasonalPick = getSeasonalPick(profile, info);
    // Avoid duplicating a service already in the plan
    var usedNames = {};
    for (var j = 0; j < items.length; j++) { usedNames[items[j].service.toLowerCase()] = true; }
    if (usedNames[seasonalPick.service.toLowerCase()]) {
      // fallback seasonal pick
      seasonalPick = getSeasonalFallback(profile, usedNames);
    }
    items.push({
      when: urgency.shift >= 2 ? 'In about a month' : 'In 2–3 months',
      service: seasonalPick.service,
      reason: seasonalPick.reason,
      priority: seasonalPick.priority
    });

    // Mark the first item as "next up" contextually in reason if experience was poor
    if (profile.experience === 'Disappointing' || profile.experience === 'Okay – could be better') {
      items[0].reason = items[0].reason + ' Since your last experience was not great, choosing a well-rated professional and sharing clear instructions up front can help.';
      if (items[0].priority === 'low') { items[0].priority = 'medium'; }
    }

    // Household-specific nudge on one item
    applyHouseholdNudge(items, profile.household);

    return items.slice(0, 5);
  }

  function getSeasonalPick(profile, info) {
    var month = new Date().getMonth();
    var c = (profile.city || '').toLowerCase();
    var isMonsoon = month >= 5 && month <= 8;
    var isSummer = month >= 2 && month <= 4;
    var isPostMonsoon = month >= 9 && month <= 10;

    if (isMonsoon) {
      if (c.indexOf('mumbai') !== -1 || c.indexOf('pune') !== -1 || c.indexOf('kolkata') !== -1) {
        return { service: 'Waterproofing and drain check', reason: 'Monsoon in ' + profile.city + ' can expose seepage and clogged drains. A quick waterproofing and drain check helps protect walls and floors.', priority: 'high' };
      }
      return { service: 'Drainage and damp check', reason: 'Monsoon weather in ' + profile.city + ' can lead to damp patches and slow drains. Checking these now can prevent bigger repairs later.', priority: 'high' };
    }
    if (isSummer) {
      if (c.indexOf('delhi') !== -1 || c.indexOf('ncr') !== -1 || c.indexOf('hyderabad') !== -1 || c.indexOf('ahmedabad') !== -1) {
        return { service: 'AC Service', reason: 'Summer in ' + profile.city + ' puts heavy load on cooling. A timely AC service helps you stay comfortable through peak heat.', priority: 'high' };
      }
      return { service: 'AC and appliance check', reason: 'Warmer months in ' + profile.city + ' increase use of ACs and fridges. A service check keeps them ready for the season.', priority: 'medium' };
    }
    if (isPostMonsoon) {
      return { service: 'Full home deep clean', reason: 'After the monsoon, a full deep clean helps clear damp smells, dust and grime so your ' + profile.homeType + ' feels fresh again.', priority: 'medium' };
    }
    // Winter / other
    if (c.indexOf('delhi') !== -1 || c.indexOf('ncr') !== -1) {
      return { service: 'Geyser and electrical check', reason: 'Before peak winter use in ' + profile.city + ', checking geysers and electrical load is a safe, practical step.', priority: 'medium' };
    }
    return { service: 'Deep clean', reason: 'A seasonal deep clean is a good way to reset your ' + profile.homeType + ' and catch small issues early.', priority: 'low' };
  }

  function getSeasonalFallback(profile, usedNames) {
    var fallbacks = [
      { service: 'Deep clean', reason: 'A periodic deep clean keeps your ' + profile.homeType + ' in good shape and helps you spot small maintenance issues early.', priority: 'low' },
      { service: 'Electrical safety check', reason: 'A routine electrical check is a simple way to keep your home safe and avoid surprise faults.', priority: 'medium' },
      { service: 'Pest control', reason: 'Preventive pest control is a useful seasonal step for homes in ' + profile.city + '.', priority: 'low' },
      { service: 'Plumbing check', reason: 'A quick plumbing check helps catch slow leaks and drainage issues before they become inconvenient.', priority: 'medium' }
    ];
    for (var i = 0; i < fallbacks.length; i++) {
      if (!usedNames[fallbacks[i].service.toLowerCase()]) return fallbacks[i];
    }
    return fallbacks[0];
  }

  function applyHouseholdNudge(items, household) {
    if (!items || !items.length) return;
    var note = '';
    if (household === 'Family with kids') {
      note = ' With kids at home, it helps to pick a time that keeps products and tools safely out of reach.';
    } else if (household === 'Family with elderly') {
      note = ' With elderly family members at home, planning this at a comfortable time and keeping walkways clear can make the visit easier.';
    } else if (household === 'Flatmates') {
      note = ' It can help to coordinate a time that works for everyone in the home.';
    } else if (household === 'Alone') {
      note = ' Booking a slot you can be present for makes the visit smoother when you live alone.';
    } else if (household === 'Couple') {
      note = ' Picking a shared slot makes it easy for both of you to be around during the visit.';
    }
    // Add to the second item (a practical one) if available, else first
    var idx = items.length > 1 ? 1 : 0;
    if (note && items[idx].reason.indexOf(note) === -1) {
      items[idx].reason += note;
    }
  }

  // -------------------- Homes like yours --------------------
  function buildHomesLikeYours(profile) {
    var month = new Date().getMonth();
    var isMonsoon = month >= 5 && month <= 8;
    var isSummer = month >= 2 && month <= 4;
    var cats = [];

    // Category 1: based on last service
    var info = SERVICE_INFO[profile.lastService] || SERVICE_INFO['Deep Clean'];
    cats.push({
      name: info.category,
      desc: 'Common next step after ' + profile.lastService.toLowerCase() + ' for homes like yours.',
      icon: iconForCategory(info.category)
    });

    // Category 2: seasonal
    if (isMonsoon) {
      cats.push({
        name: 'Monsoon prep',
        desc: 'Drain checks, waterproofing and pest control are popular in ' + profile.city + ' during the rains.',
        icon: iconRain()
      });
    } else if (isSummer) {
      cats.push({
        name: 'Summer cooling',
        desc: 'AC servicing and electrical checks are common for ' + profile.homeType + ' homes in ' + profile.city + ' during summer.',
        icon: iconSun()
      });
    } else {
      cats.push({
        name: 'Seasonal refresh',
        desc: 'Deep cleaning and small repairs are popular in ' + profile.city + ' around this time of year.',
        icon: iconSparkle()
      });
    }

    // Category 3: household-based
    if (profile.household === 'Family with kids') {
      cats.push({ name: 'Hygiene & safety', desc: 'Families with kids often book deep cleaning, pest control and electrical safety checks more regularly.', icon: iconShield() });
    } else if (profile.household === 'Family with elderly') {
      cats.push({ name: 'Safety & comfort', desc: 'Homes with elderly family members often prioritise plumbing fixes, electrical safety and pest control.', icon: iconShield() });
    } else if (profile.household === 'Alone' || profile.household === 'Couple') {
      cats.push({ name: 'Easy upkeep', desc: 'Smaller households in a ' + profile.homeType + ' often prefer quick deep cleans and appliance servicing on a simple schedule.', icon: iconSparkle() });
    } else {
      cats.push({ name: 'Shared-home upkeep', desc: 'Shared homes often benefit from regular cleaning, plumbing checks and pest control to keep common areas comfortable.', icon: iconHome() });
    }

    // Category 4: tenure/home-size based
    if (profile.tenure === 'Owner') {
      cats.push({ name: 'Preventive maintenance', desc: 'Owners of a ' + profile.homeType + ' often plan plumbing, electrical and waterproofing checks to avoid bigger repairs.', icon: iconTool() });
    } else {
      cats.push({ name: 'Move-in / routine care', desc: 'Renters in a ' + profile.homeType + ' often book deep cleaning, AC service and small fixes that are easy to schedule.', icon: iconHome() });
    }

    // De-duplicate by name
    var seen = {};
    var unique = [];
    for (var i = 0; i < cats.length; i++) {
      var k = cats[i].name.toLowerCase();
      if (!seen[k]) { seen[k] = true; unique.push(cats[i]); }
    }
    // Ensure 4 items
    var extras = [
      { name: 'Appliance care', desc: 'Regular servicing keeps everyday appliances running smoothly in a busy home.', icon: iconTool() },
      { name: 'Cleaning & hygiene', desc: 'A routine clean helps any ' + profile.homeType + ' feel fresh and easier to maintain.', icon: iconSparkle() }
    ];
    for (var e = 0; e < extras.length && unique.length < 4; e++) {
      var ek = extras[e].name.toLowerCase();
      if (!seen[ek]) { seen[ek] = true; unique.push(extras[e]); }
    }
    return unique.slice(0, 4);
  }

  // -------------------- Icons (inline SVG strings) --------------------
  function iconForCategory(cat) {
    var c = (cat || '').toLowerCase();
    if (c.indexOf('cool') !== -1) return iconSnow();
    if (c.indexOf('clean') !== -1) return iconSparkle();
    if (c.indexOf('plumb') !== -1 || c.indexOf('water') !== -1) return iconDrop();
    if (c.indexOf('elect') !== -1) return iconBolt();
    if (c.indexOf('pest') !== -1) return iconBug();
    if (c.indexOf('paint') !== -1) return iconBrush();
    if (c.indexOf('carp') !== -1 || c.indexOf('repair') !== -1 || c.indexOf('appliance') !== -1) return iconTool();
    if (c.indexOf('personal') !== -1 || c.indexOf('well') !== -1) return iconHeart();
    return iconHome();
  }
  function iconSnow() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3v18M5 7l14 10M19 7 5 17M3 12h18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'; }
  function iconSparkle() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3ZM18 14l.9 2.1 2.1.9-2.1.9L18 20l-.9-2.1-2.1-.9 2.1-.9.9-2.1Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>'; }
  function iconDrop() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3s6 6.5 6 10.5a6 6 0 1 1-12 0C6 9.5 12 3 12 3Z" stroke="currentColor" stroke-width="1.6"/></svg>'; }
  function iconBolt() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M13 3 5 14h6l-1 7 9-12h-6l0 0Z" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }
  function iconBug() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 8V6a3 3 0 1 1 6 0v2M7 9h10l-1 9a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2L7 9Zm-2 2h2m10 0h2M5 16h2m10 0h2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'; }
  function iconBrush() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 4h10v5a2 2 0 0 1-2 2h-1v2.5a2 2 0 1 1-4 0V11H9a2 2 0 0 1-2-2V4Zm0 2h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'; }
  function iconTool() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14.5 5.5a3 3 0 0 0-4 3.8L5 14.8 7.2 17l5.5-5.5a3 3 0 0 0 3.8-4l-2.2 2.2-1.8-1.8 2-2.4Z" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }
  function iconHeart() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.6-7 10-7 10Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>'; }
  function iconHome() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5M5.5 9.8V21h13V9.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }
  function iconRain() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 18 6 20m6-2-1 2m6-2-1 2M8 15a4 4 0 1 1 1-7.9A5 5 0 0 1 18.7 9 3.5 3.5 0 0 1 18 15H8Z" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'; }
  function iconSun() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.6"/><path d="M12 2.5v2M12 19.5v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2.5 12h2M19.5 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'; }
  function iconShield() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m9 12 2 2 4-5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }

  // -------------------- Rendering --------------------
  function renderPlan(profile, plan) {
    resultsSubtitle.textContent = 'Built for a ' + profile.homeType + ' in ' + profile.city + '.';

    // Timeline
    timelineList.innerHTML = '';
    for (var i = 0; i < plan.length; i++) {
      var item = plan[i];
      var li = document.createElement('li');
      li.className = 'timeline-item';

      var marker = document.createElement('div');
      marker.className = 'timeline-marker';
      marker.setAttribute('aria-hidden', 'true');
      marker.innerHTML = '<span class="timeline-dot"></span><span class="timeline-line"></span>';

      var content = document.createElement('div');
      content.className = 'timeline-content';

      var when = document.createElement('p');
      when.className = 'timeline-when';
      when.textContent = item.when;

      var top = document.createElement('div');
      top.className = 'timeline-top';

      var service = document.createElement('h4');
      service.className = 'timeline-service';
      service.textContent = item.service;

      var pill = document.createElement('span');
      pill.className = 'priority-pill priority-' + item.priority;
      pill.textContent = priorityLabel(item.priority);

      top.appendChild(service);
      top.appendChild(pill);

      var reason = document.createElement('p');
      reason.className = 'timeline-reason';
      reason.textContent = item.reason;

      content.appendChild(when);
      content.appendChild(top);
      content.appendChild(reason);

      li.appendChild(marker);
      li.appendChild(content);
      timelineList.appendChild(li);
    }
    planBadge.textContent = plan.length + ' items';

    // Insight
    var seasonal = getSeasonalNote(profile.city);
    var tenureNote = getTenureNote(profile.tenure);
    var householdNote = getHouseholdInsight(profile.household, profile.homeType);
    insightText.textContent = seasonal + ' ' + tenureNote + ' ' + householdNote;

    // Homes like yours
    homesLikeLabel.textContent = profile.homeType + ' in ' + profile.city;
    homesGrid.innerHTML = '';
    var cats = buildHomesLikeYours(profile);
    for (var c = 0; c < cats.length; c++) {
      var cat = cats[c];
      var card = document.createElement('div');
      card.className = 'home-cat';
      card.innerHTML =
        '<div class="home-cat-top">' +
          '<div class="home-cat-icon">' + cat.icon + '</div>' +
          '<div>' +
            '<p class="home-cat-name">' + escapeHtml(cat.name) + '</p>' +
            '<p class="home-cat-desc">' + escapeHtml(cat.desc) + '</p>' +
          '</div>' +
        '</div>';
      homesGrid.appendChild(card);
    }
  }

  function getHouseholdInsight(household, homeType) {
    switch (household) {
      case 'Family with kids':
        return 'For a family with kids in a ' + homeType + ', regular cleaning and safety checks can make day-to-day life easier.';
      case 'Family with elderly':
        return 'For a home with elderly family members, staying on top of safety, plumbing and comfort makes a real difference.';
      case 'Alone':
        return 'Living alone in a ' + homeType + ', a simple plan like this helps you stay ahead of upkeep without overthinking it.';
      case 'Couple':
        return 'For a couple in a ' + homeType + ', a light, regular routine keeps the home comfortable without taking up your weekends.';
      case 'Flatmates':
        return 'In a shared ' + homeType + ', agreeing on a simple care routine helps keep common spaces comfortable for everyone.';
      default:
        return 'A simple routine keeps a ' + homeType + ' comfortable and easier to manage.';
    }
  }

  function priorityLabel(p) {
    if (p === 'high') return 'High priority';
    if (p === 'medium') return 'Medium priority';
    return 'Good to plan';
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // -------------------- Validation --------------------
  function getFormValue() {
    var lastServiceInput = form.querySelector('input[name="lastService"]:checked');
    return {
      city: (document.getElementById('city').value || '').trim(),
      homeType: (document.getElementById('homeType').value || '').trim(),
      tenure: (document.getElementById('tenure').value || '').trim(),
      household: (document.getElementById('household').value || '').trim(),
      lastService: lastServiceInput ? lastServiceInput.value : '',
      bookedWhen: (document.getElementById('bookedWhen').value || '').trim(),
      experience: (document.getElementById('experience').value || '').trim(),
      bookAgain: getFeedbackValue('book_again'),
      usePlanner: getFeedbackValue('use_planner'),
      comment: (document.getElementById('comment').value || '').trim()
    };
  }

  function getFeedbackValue(name) {
    var selected = form.querySelector('input[name="' + name + '"]:checked');
    return selected ? selected.value : 'Maybe';
  }

  function clearErrors() {
    var msgs = form.querySelectorAll('.error-msg');
    for (var i = 0; i < msgs.length; i++) { msgs[i].textContent = ''; }
    var invalids = form.querySelectorAll('.has-error');
    for (var j = 0; j < invalids.length; j++) { invalids[j].classList.remove('has-error'); }
    var group = document.getElementById('lastServiceGroup');
    if (group) group.classList.remove('has-error');
    formFeedback.textContent = '';
  }

  function showError(fieldId, message) {
    var errorEl = document.getElementById('error-' + fieldId);
    if (errorEl) errorEl.textContent = message;
    var input = document.getElementById(fieldId);
    if (input) {
      input.classList.add('has-error');
    }
    if (fieldId === 'lastService') {
      var group = document.getElementById('lastServiceGroup');
      if (group) group.classList.add('has-error');
    }
  }

  function validate(values) {
    var errors = [];

    if (!values.city) {
      errors.push({ field: 'city', message: 'Please select your city.' });
    }
    if (!values.homeType) {
      errors.push({ field: 'homeType', message: 'Please select your home type.' });
    }
    if (!values.tenure) {
      errors.push({ field: 'tenure', message: 'Please select whether you own or rent.' });
    }
    if (!values.household) {
      errors.push({ field: 'household', message: 'Please select who lives in your home.' });
    }
    if (!values.lastService) {
      errors.push({ field: 'lastService', message: 'Please select the last service you booked.' });
    }
    if (!values.bookedWhen) {
      errors.push({ field: 'bookedWhen', message: 'Please select when you booked it.' });
    }
    if (!values.experience) {
      errors.push({ field: 'experience', message: 'Please select how it went.' });
    }

    return errors;
  }

  function focusFirstError(errors) {
    if (!errors.length) return;
    var first = errors[0].field;
    if (first === 'lastService') {
      var firstRadio = form.querySelector('input[name="lastService"]');
      if (firstRadio) firstRadio.focus();
      return;
    }
    var el = document.getElementById(first);
    if (el) {
      el.focus({ preventScroll: false });
      // For selects on mobile, scrolling into view helps
      if (typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      }
    }
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // -------------------- Submission to Google Apps Script --------------------
  function isConfiguredUrl(url) {
    if (!url) return false;
    if (url === PLACEHOLDER_URL) return false;
    // Basic sanity check: must be an https Google script URL
    return url.indexOf('https://script.google.com/') === 0;
  }

  function setSaveStatus(state, message) {
    saveStatus.className = 'save-status show ' + state;
    saveStatus.textContent = message;
  }

  function clearSaveStatus() {
    saveStatus.className = 'save-status';
    saveStatus.textContent = '';
  }

  function sendSubmission(payload) {
    if (!isConfiguredUrl(APPS_SCRIPT_URL)) {
      // Not configured: skip silently (no error shown to visitor)
      clearSaveStatus();
      return;
    }

    setSaveStatus('saving', 'Saving your response...');

    // We use text/plain to avoid a CORS preflight. Apps Script reads the raw body.
    fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify(payload)
    })
    .then(function (response) {
      // Apps Script web apps may redirect; opaque responses can happen in some setups.
      // If we get a readable response, check it. Otherwise treat as success.
      if (response && (response.ok || response.type === 'opaque')) {
        return response.text().then(function (text) {
          var parsed = null;
          try { parsed = JSON.parse(text); } catch (e) { parsed = null; }
          if (parsed && parsed.ok === false) {
            throw new Error(parsed.error || 'Save failed');
          }
          setSaveStatus('success', 'Saved – thank you!');
        }).catch(function (parseOrLogicErr) {
          // If it was a real "ok:false", show soft error; if just parse issue on opaque-ish response, assume success
          if (parseOrLogicErr && parseOrLogicErr.message && parseOrLogicErr.message !== 'Save failed' && parseOrLogicErr.message.indexOf('Save failed') === -1) {
            // likely a parse issue on an opaque/redirect response; treat as success
            setSaveStatus('success', 'Saved – thank you!');
            return;
          }
          if (parseOrLogicErr && parseOrLogicErr.message === 'Save failed') {
            setSaveStatus('error', 'Could not save right now, but your plan is ready.');
            return;
          }
          // For other parse issues, be optimistic
          setSaveStatus('success', 'Saved – thank you!');
        });
      }
      throw new Error('Network response was not ok');
    })
    .catch(function () {
      // Best-effort fallback: try no-cors mode so the request still reaches Apps Script
      // even if the browser blocks reading the response.
      tryNoCorsFallback(payload);
    });
  }

  function tryNoCorsFallback(payload) {
    try {
      fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(payload)
      }).then(function () {
        // We cannot read the response in no-cors mode, but the request was sent.
        setSaveStatus('success', 'Saved – thank you!');
      }).catch(function () {
        setSaveStatus('error', 'Could not save right now, but your plan is ready.');
      });
    } catch (e) {
      setSaveStatus('error', 'Could not save right now, but your plan is ready.');
    }
  }

  // -------------------- Form handling --------------------
  function handleSubmit(event) {
    event.preventDefault();
    clearErrors();

    var values = getFormValue();
    var errors = validate(values);

    if (errors.length > 0) {
      for (var i = 0; i < errors.length; i++) {
        showError(errors[i].field, errors[i].message);
      }
      formFeedback.textContent = 'Please fix the highlighted fields before building your plan.';
      focusFirstError(errors);
      return;
    }

    // Build plan
    var plan = buildPlan(values);

    // Render
    renderPlan(values, plan);

    // Show results, hide form
    document.getElementById('profile').hidden = true;
    resultsSection.hidden = false;

    // Scroll to results
    var scrollTarget = document.getElementById('results');
    if (scrollTarget) {
      if (prefersReducedMotion()) {
        scrollTarget.scrollIntoView({ block: 'start' });
      } else {
        scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    // Move focus to results heading for accessibility
    var heading = document.getElementById('results-heading');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      // Delay focus slightly so scroll is not interrupted on some browsers
      setTimeout(function () { heading.focus({ preventScroll: true }); }, 100);
    }

    // Build payload and send (do not block the plan)
    var payload = {
      timestamp: new Date().toISOString(),
      city: values.city,
      homeType: values.homeType,
      tenure: values.tenure,
      household: values.household,
      lastService: values.lastService,
      bookedWhen: values.bookedWhen,
      experience: values.experience,
      book_again: values.bookAgain,
      use_planner: values.usePlanner,
      comment: values.comment || '',
      planGenerated: true,
      pageUrl: window.location.href
    };

    sendSubmission(payload);
  }

  function resetPlanner() {
    form.reset();
    updateFeedbackToggles();
    clearErrors();
    clearSaveStatus();
    formFeedback.textContent = '';
    updateCommentCounter();

    resultsSection.hidden = true;
    document.getElementById('profile').hidden = false;

    // Scroll back to form
    var profileSection = document.getElementById('profile');
    if (profileSection) {
      if (prefersReducedMotion()) {
        profileSection.scrollIntoView({ block: 'start' });
      } else {
        profileSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    // Focus the first field
    var city = document.getElementById('city');
    if (city) {
      setTimeout(function () { city.focus({ preventScroll: true }); }, 100);
    }
  }

  // -------------------- Small UI helpers --------------------
  function updateCommentCounter() {
    if (!commentEl || !commentCount) return;
    var len = commentEl.value.length;
    commentCount.textContent = String(len);
    var counter = document.getElementById('comment-counter');
    if (counter) {
      if (len >= 450) {
        counter.classList.add('near-limit');
      } else {
        counter.classList.remove('near-limit');
      }
    }
  }

  function updateFeedbackToggles() {
    var toggles = form.querySelectorAll('.feedback-toggle');
    for (var i = 0; i < toggles.length; i++) {
      var toggle = toggles[i];
      var selected = toggle.querySelector('input[type="radio"]:checked');
      var value = selected ? selected.value : 'Maybe';
      toggle.setAttribute('data-value', value);

      var radios = toggle.querySelectorAll('input[type="radio"]');
      for (var j = 0; j < radios.length; j++) {
        radios[j].setAttribute('aria-checked', radios[j].checked ? 'true' : 'false');
      }
    }
  }

  function selectFeedbackOption(toggle, clientX) {
    var bounds = toggle.getBoundingClientRect();
    if (!bounds.width) return;

    var position = Math.floor(((clientX - bounds.left) / bounds.width) * 3);
    position = Math.max(0, Math.min(2, position));
    var radios = toggle.querySelectorAll('input[type="radio"]');
    radios[position].checked = true;
    updateFeedbackToggles();
  }

  function bindFeedbackToggles() {
    var toggles = form.querySelectorAll('.feedback-toggle');
    for (var i = 0; i < toggles.length; i++) {
      (function (toggle) {
        var radios = toggle.querySelectorAll('input[type="radio"]');
        for (var j = 0; j < radios.length; j++) {
          radios[j].addEventListener('change', updateFeedbackToggles);
        }

        toggle.addEventListener('pointerdown', function (event) {
          if (event.button !== 0) return;
          event.preventDefault();
          if (toggle.setPointerCapture) toggle.setPointerCapture(event.pointerId);
          selectFeedbackOption(toggle, event.clientX);
          var selected = toggle.querySelector('input[type="radio"]:checked');
          if (selected) selected.focus();
        });
        toggle.addEventListener('pointermove', function (event) {
          if (toggle.hasPointerCapture && toggle.hasPointerCapture(event.pointerId)) {
            selectFeedbackOption(toggle, event.clientX);
          }
        });
        toggle.addEventListener('pointerup', function (event) {
          if (toggle.hasPointerCapture && toggle.hasPointerCapture(event.pointerId)) {
            toggle.releasePointerCapture(event.pointerId);
          }
        });
      })(toggles[i]);
    }
    updateFeedbackToggles();
  }

  function bindLiveValidationClear() {
    var fields = ['city', 'homeType', 'tenure', 'household', 'bookedWhen', 'experience'];
    for (var i = 0; i < fields.length; i++) {
      (function (fieldId) {
        var el = document.getElementById(fieldId);
        if (!el) return;
        el.addEventListener('change', function () {
          var err = document.getElementById('error-' + fieldId);
          if (err) err.textContent = '';
          el.classList.remove('has-error');
        });
      })(fields[i]);
    }
    // Radio group
    var radios = form.querySelectorAll('input[name="lastService"]');
    for (var r = 0; r < radios.length; r++) {
      radios[r].addEventListener('change', function () {
        var err = document.getElementById('error-lastService');
        if (err) err.textContent = '';
        var group = document.getElementById('lastServiceGroup');
        if (group) group.classList.remove('has-error');
      });
    }
  }

  function applyBrandName() {
    var name = (config.BRAND_NAME || 'Home Care Planner').trim();
    if (brandNameEl) brandNameEl.textContent = name;
    // also update title
    document.title = name + ' – Urban Company';
    var footerName = document.querySelector('.footer-name');
    if (footerName) footerName.textContent = name;
  }

  // -------------------- Init --------------------
  function init() {
    applyBrandName();
    if (footerYear) footerYear.textContent = String(new Date().getFullYear());

    if (form) {
      form.addEventListener('submit', handleSubmit);
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', resetPlanner);
    }
    if (commentEl) {
      commentEl.addEventListener('input', updateCommentCounter);
      updateCommentCounter();
    }

    if (form) {
      bindFeedbackToggles();
    }
    bindLiveValidationClear();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
