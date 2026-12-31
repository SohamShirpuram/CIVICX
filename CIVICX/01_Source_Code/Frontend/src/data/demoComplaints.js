export const TIMELINE_STAGES = [
  'submitted',
  'underReview',
  'assigned',
  'inProgress',
  'resolved'
];

export const DEMO_COMPLAINTS = [
  {
    id: 'JS-DEMO-001',
    isDemo: true,
    department: 'Water Supply Department',
    subCategory: 'Water leakage',
    categoryLabels: {
      English: 'Water Supply',
      Hindi: 'जल आपूर्ति',
      Marathi: 'पाणीपुरवठा'
    },
    locationLabels: {
      English: 'Vazirabad, Nanded',
      Hindi: 'वज़ीराबाद, नांदेड़',
      Marathi: 'वझिराबाद, नांदेड'
    },
    submittedDateLabels: {
      English: '16 Dec 2026',
      Hindi: '16 दिसम्बर 2026',
      Marathi: '१६ डिसेंबर २०२६'
    },
    lastUpdatedDateLabels: {
      English: '17 Dec 2026',
      Hindi: '17 दिसम्बर 2026',
      Marathi: '१७ डिसेंबर २०२६'
    },
    statusKey: 'inProgress',
    historyStatusClass: 'progress',
    stageDates: {
      submitted: {
        English: '16 Dec 2026',
        Hindi: '16 दिसम्बर 2026',
        Marathi: '१६ डिसेंबर २०२६'
      },
      underReview: {
        English: '16 Dec 2026',
        Hindi: '16 दिसम्बर 2026',
        Marathi: '१६ डिसेंबर २०२६'
      },
      assigned: {
        English: '17 Dec 2026',
        Hindi: '17 दिसम्बर 2026',
        Marathi: '१७ डिसेंबर २०२६'
      },
      inProgress: {
        English: '17 Dec 2026',
        Hindi: '17 दिसम्बर 2026',
        Marathi: '१७ डिसेंबर २०२६'
      },
      resolved: null
    }
  },
  {
    id: 'JS-DEMO-002',
    isDemo: true,
    department: 'Roads and Public Works Department',
    subCategory: 'Road potholes',
    categoryLabels: {
      English: 'Road Repair',
      Hindi: 'सड़क मरम्मत',
      Marathi: 'रस्ता दुरुस्ती'
    },
    locationLabels: {
      English: 'Shivaji Nagar, Nanded',
      Hindi: 'शिवाजी नगर, नांदेड़',
      Marathi: 'शिवाजी नगर, नांदेड'
    },
    submittedDateLabels: {
      English: '14 Dec 2026',
      Hindi: '14 दिसम्बर 2026',
      Marathi: '१४ डिसेंबर २०२६'
    },
    lastUpdatedDateLabels: {
      English: '16 Dec 2026',
      Hindi: '16 दिसम्बर 2026',
      Marathi: '१६ डिसेंबर २०२६'
    },
    statusKey: 'resolved',
    historyStatusClass: 'resolved',
    stageDates: {
      submitted: {
        English: '14 Dec 2026',
        Hindi: '14 दिसम्बर 2026',
        Marathi: '१४ डिसेंबर २०२६'
      },
      underReview: {
        English: '14 Dec 2026',
        Hindi: '14 दिसम्बर 2026',
        Marathi: '१४ डिसेंबर २०२६'
      },
      assigned: {
        English: '15 Dec 2026',
        Hindi: '15 दिसम्बर 2026',
        Marathi: '१५ डिसेंबर २०२६'
      },
      inProgress: {
        English: '15 Dec 2026',
        Hindi: '15 दिसम्बर 2026',
        Marathi: '१५ डिसेंबर २०२६'
      },
      resolved: {
        English: '16 Dec 2026',
        Hindi: '16 दिसम्बर 2026',
        Marathi: '१६ डिसेंबर २०२६'
      }
    }
  },
  {
    id: 'JS-DEMO-003',
    isDemo: true,
    department: 'Solid Waste Management Department',
    subCategory: 'Garbage not collected',
    categoryLabels: {
      English: 'Garbage Collection',
      Hindi: 'कचरा संग्रहण',
      Marathi: 'कचरा संकलन'
    },
    locationLabels: {
      English: 'Taroda Naka, Nanded',
      Hindi: 'तरोडा नाका, नांदेड़',
      Marathi: 'तरोडा नाका, नांदेड'
    },
    submittedDateLabels: {
      English: '12 Dec 2026',
      Hindi: '12 दिसम्बर 2026',
      Marathi: '१२ डिसेंबर २०२६'
    },
    lastUpdatedDateLabels: {
      English: '12 Dec 2026',
      Hindi: '12 दिसम्बर 2026',
      Marathi: '१२ डिसेंबर २०२६'
    },
    statusKey: 'pending',
    historyStatusClass: 'pending',
    stageDates: {
      submitted: {
        English: '12 Dec 2026',
        Hindi: '12 दिसम्बर 2026',
        Marathi: '१२ डिसेंबर २०२६'
      },
      underReview: null,
      assigned: null,
      inProgress: null,
      resolved: null
    }
  }
];

/**
 * Looks up a demo complaint by reference ID (case-insensitive, whitespace-trimmed).
 */
export function findDemoComplaint(rawId) {
  if (typeof rawId !== 'string') return null;
  const normalized = rawId.trim().toUpperCase();
  if (!normalized) return null;
  return DEMO_COMPLAINTS.find((item) => item.id === normalized) || null;
}

const ACTIVE_STAGE_INDEX_BY_STATUS = {
  pending: 1,
  underReview: 1,
  assigned: 2,
  inProgress: 3,
  resolved: TIMELINE_STAGES.length,
  rejected: 1
};

/**
 * Builds the 5-stage progress timeline from a complaint record's status and stage dates.
 */
export function buildComplaintTimeline(record, language = 'English') {
  if (!record) return [];
  const activeIndex = ACTIVE_STAGE_INDEX_BY_STATUS[record.statusKey] ?? 1;

  return TIMELINE_STAGES.map((stageKey, index) => {
    let state = 'pending';
    if (record.statusKey === 'resolved' || index < activeIndex) {
      state = 'completed';
    } else if (index === activeIndex) {
      state = 'active';
    }

    const dateObj = record.stageDates?.[stageKey];
    const date = dateObj ? dateObj[language] || dateObj.English : '';

    return {
      key: stageKey,
      stepNumber: index + 1,
      state,
      date
    };
  });
}
