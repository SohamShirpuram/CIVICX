/**
 * Multilingual UI text for the NWCMC-inspired नांदेड वाघाळा शहर महानगरपालिका, नांदेड Citizen Homepage.
 * Preserves English (en), Hindi (hi), and Marathi (mr).
 * Uses zero fabricated official data — unavailable services display "Coming Soon".
 */

export const HOMEPAGE_PORTAL_TEXT = {
  en: {
    skipToMain: 'Skip to main content',
    brandTitle: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड',
    brandSubtitle: 'नागरिक सेवा पोर्टल',
    utility: {
      govLabel: 'Official Municipal Citizen Service Portal',
      accessibilityBtn: 'Accessibility',
      fontDecrease: 'Decrease font size',
      fontReset: 'Reset font size',
      fontIncrease: 'Increase font size',
      darkMode: 'Dark Mode',
      lightMode: 'Light Mode',
      themeToggleAria: 'Toggle dark or light mode',
      loginShortcut: 'Citizen Login',
      staffShortcut: 'Staff Portal'
    },
    search: {
      placeholder: 'Search services, departments, or enter complaint ID (e.g. NMC-2026-000001)',
      ariaLabel: 'Search citizen services or complaint ID',
      submitAria: 'Search',
      voiceAria: 'Search by voice',
      voiceListening: 'Listening… speak service name',
      voiceUnsupported: 'Voice search is not supported in this browser. Please type your search.',
      voiceError: 'Could not capture voice input. Please try typing instead.',
      noResults: 'No matching service or section found. Try "Complaint", "Track", "Property Tax", or "RTI".',
      clearLabel: 'Clear search',
      resultsLabel: 'Search results'
    },
    nav: {
      home: 'Home',
      about: 'About Us',
      departments: 'Departments',
      rules: 'Rules',
      services: 'Citizen Services',
      rti: 'RTI',
      charter: 'Citizen Charter',
      notices: 'Notices',
      tenders: 'Tenders',
      contact: 'Contact'
    },
    hero: {
      badge: 'NWCMC · नांदेड वाघाळा शहर महानगरपालिका, नांदेड',
      title: 'Connecting Citizens with Better City Services',
      subtitle: 'Register civic grievances, upload evidence, track live progress, and access Nanded-Waghala City Municipal Corporation citizen services in Marathi, Hindi, and English.',
      buildingAlt: 'Nanded-Waghala City Municipal Corporation building, Nanded',
      primaryCta: 'Register Complaint',
      secondaryCta: 'Track Complaint',
      tertiaryCta: 'Citizen Services'
    },
    officials: {
      tag: 'MUNICIPAL LEADERSHIP',
      heading: 'Key Officials & Leadership',
      subtitle: 'Verified elected representatives and municipal administration serving citizens of Nanded-Waghala.'
    },
    services: {
      tag: 'CITIZEN SERVICES',
      heading: 'Citizen Services',
      subtitle: 'Access municipal services, register grievances and track your applications from one place.',
      availableHeading: 'Available Services',
      upcomingHeading: 'Upcoming Services',
      liveBadge: 'Live',
      comingSoonBadge: 'Coming Soon',
      openAction: 'Open Service',
      infoAction: 'View Status',
      comingSoonTitle: 'Service Coming Soon',
      comingSoonBody: 'This service is not yet integrated with a live NWCMC backend API or payment gateway. No online payment, application, or certificate is generated here yet.',
      comingSoonAlt: 'For civic grievances related to this service, you may register a complaint online.',
      closeModal: 'Close',
      items: [
        { id: 'complaint-registration', icon: 'file', title: 'Complaint Registration', description: 'Submit municipal grievances with photos, ward details, and voice intake.', live: true, route: 'register' },
        { id: 'track-complaint', icon: 'search', title: 'Track Complaint', description: 'Check live status, officer remarks, resolution proof, and history by ID.', live: true, route: 'track' },
        { id: 'property-tax', icon: 'home', title: 'Property Tax', description: 'Online property tax assessment and payment integration.', live: false },
        { id: 'water-tax', icon: 'droplet', title: 'Water Tax', description: 'Municipal water bill inquiry and online payment portal.', live: false },
        { id: 'birth-certificate', icon: 'baby', title: 'Birth Certificate', description: 'Digital application and verification for birth certificates.', live: false },
        { id: 'death-certificate', icon: 'scroll', title: 'Death Certificate', description: 'Digital request and status tracking for death certificates.', live: false },
        { id: 'marriage-certificate', icon: 'heart', title: 'Marriage Certificate', description: 'Marriage registration booking and certificate download.', live: false },
        { id: 'trade-licence', icon: 'store', title: 'Trade Licence', description: 'Business trade licence issuance and renewal service.', live: false },
        { id: 'fire-noc', icon: 'flame', title: 'Fire NOC', description: 'Fire safety no-objection certificate application workflow.', live: false },
        { id: 'rti-rts', icon: 'scale', title: 'RTI / RTS', description: 'Right to Information & Right to Services public portal.', live: false },
        { id: 'e-tender', icon: 'briefcase', title: 'E-Tender', description: 'Municipal tender notices and procurement portal link.', live: false },
        { id: 'orders-circulars', icon: 'newspaper', title: 'Orders and Circulars', description: 'Official municipal orders, GRs, and administrative circulars.', live: false },
        { id: 'departments-officers', icon: 'building', title: 'Departments and Officers', description: 'Browse live municipal departments loaded directly from the server.', live: true, section: 'departments' },
        { id: 'citizen-helpdesk', icon: 'headset', title: 'Citizen Helpdesk', description: 'Ask नांदेड महानगरपालिका Assistant about grievance rules and complaint status.', live: true, action: 'assistant' }
      ]
    },
    departmentsSection: {
      tag: 'DEPARTMENTS',
      heading: 'Municipal Departments Directory',
      subtitle: 'Live department list retrieved from the नांदेड महानगरपालिका reference API. Click a department to register a complaint.',
      subCategoriesLabel: 'sub-categories',
      officerDirectoryNote: 'Individual officer contact directory: Coming Soon.',
      empty: 'No departments returned by server.'
    },
    infoSections: {
      rules: {
        tag: 'RULES & BY-LAWS',
        heading: 'Municipal Rules & Service Guidelines',
        body: 'Citizen grievance handling follows server-enforced validation, explicit citizen confirmation, role-based officer access, and active policy rules. Official downloadable municipal by-laws PDF repository is Coming Soon.',
        badge: 'Coming Soon'
      },
      rti: {
        tag: 'RTI / RTS',
        heading: 'Right to Information & Right to Services',
        body: 'Online RTI / RTS filing and proactive disclosure listings will be connected in a future release. Meanwhile, you can use the Citizen Helpdesk or Complaint Registration for civic issues.',
        badge: 'Coming Soon'
      },
      charter: {
        tag: 'CITIZEN CHARTER',
        heading: 'Citizen Charter',
        body: 'Published service-level expectations and escalation timelines are managed by the active municipal policy engine. Downloadable Citizen Charter handbook is Coming Soon.',
        badge: 'Coming Soon'
      },
      notices: {
        tag: 'NOTICES & CIRCULARS',
        heading: 'Public Notices, Orders & Circulars',
        body: 'No live public notice feed is currently connected. Official municipal orders and circulars will appear here once published from the backend.',
        badge: 'Coming Soon'
      },
      tenders: {
        tag: 'E-TENDERS',
        heading: 'Tenders & Procurement',
        body: 'Live tender listings and e-procurement links are Coming Soon. No synthetic tender records are displayed on this portal.',
        badge: 'Coming Soon'
      }
    },
    floating: {
      railLabel: 'Quick citizen tools',
      whatsapp: 'WhatsApp',
      whatsappTitle: 'WhatsApp Helpdesk — Coming Soon',
      whatsappBody: 'Official NWCMC WhatsApp messaging integration is not yet connected. Please use the नांदेड महानगरपालिका Assistant chatbot or Complaint Registration portal.',
      chatbot: 'Assistant',
      feedback: 'Feedback',
      feedbackTitle: 'Citizen Feedback',
      feedbackBody: 'To keep feedback tied to genuine grievance records, please open Track Complaint with your complaint Reference ID and submit your rating after resolution.',
      feedbackCta: 'Go to Track Complaint',
      accessibility: 'Accessibility',
      accessibilityTitle: 'Accessibility Options',
      highContrast: 'High Contrast Mode',
      resetBtn: 'Reset Accessibility'
    },
    footer: {
      disclaimer: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड — आपली महानगरपालिका, आपल्या सेवेसाठी. Services labeled "Coming Soon" are not yet live.'
    }
  },
  hi: {
    skipToMain: 'मुख्य सामग्री पर जाएं',
    brandTitle: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड',
    brandSubtitle: 'नागरिक सेवा पोर्टल',
    utility: {
      govLabel: 'आधिकारिक महानगरपालिका नागरिक सेवा पोर्टल',
      accessibilityBtn: 'सुगम्यता',
      fontDecrease: 'फ़ॉन्ट आकार घटाएं',
      fontReset: 'फ़ॉन्ट आकार रीसेट करें',
      fontIncrease: 'फ़ॉन्ट आकार बढ़ाएं',
      darkMode: 'डार्क मोड',
      lightMode: 'लाइट मोड',
      themeToggleAria: 'डार्क या लाइट मोड बदलें',
      loginShortcut: 'नागरिक लॉगिन',
      staffShortcut: 'स्टाफ़ पोर्टल'
    },
    search: {
      placeholder: 'सेवा, विभाग खोजें या शिकायत आईडी दर्ज करें (जैसे NMC-2026-000001)',
      ariaLabel: 'नागरिक सेवाएं या शिकायत आईडी खोजें',
      submitAria: 'खोजें',
      voiceAria: 'आवाज़ से खोजें',
      voiceListening: 'सुन रहे हैं… सेवा का नाम बोलें',
      voiceUnsupported: 'इस ब्राउज़र में वॉइस सर्च समर्थित नहीं है। कृपया टाइप करके खोजें।',
      voiceError: 'आवाज़ पहचान नहीं हो सकी। कृपया टाइप करके खोजें।',
      noResults: 'कोई मिलती-जुलती सेवा नहीं मिली। "शिकायत", "ट्रैक", "संपत्ति कर" या "RTI" खोजें।',
      clearLabel: 'खोज साफ़ करें',
      resultsLabel: 'खोज परिणाम'
    },
    nav: {
      home: 'मुख्य पृष्ठ',
      about: 'हमारे बारे में',
      departments: 'विभाग',
      rules: 'नियम',
      services: 'नागरिक सेवाएं',
      rti: 'RTI',
      charter: 'नागरिक चार्टर',
      notices: 'सूचनाएं',
      tenders: 'निविदाएं',
      contact: 'संपर्क'
    },
    hero: {
      badge: 'NWCMC · नांदेड वाघाळा शहर महानगरपालिका, नांदेड',
      title: 'तेज़ और पारदर्शी महानगरपालिका सेवाएं एवं शिकायत निवारण',
      subtitle: 'मराठी, हिंदी और अंग्रेज़ी में नागरिक शिकायतें दर्ज करें, प्रमाण अपलोड करें, लाइव स्थिति ट्रैक करें और नांदेड वाघाळा शहर महानगरपालिका सेवाएं देखें।',
      buildingAlt: 'नांदेड वाघाळा शहर महानगरपालिका भवन, नांदेड़',
      primaryCta: 'शिकायत दर्ज करें',
      secondaryCta: 'शिकायत ट्रैक करें',
      tertiaryCta: 'नागरिक सेवाएं'
    },
    officials: {
      tag: 'महानगरपालिका नेतृत्व',
      heading: 'प्रमुख पदाधिकारी एवं नेतृत्व',
      subtitle: 'नांदेड वाघाळा के नागरिकों की सेवा में समर्पित सत्यापित जनप्रतिनिधि एवं प्रशासनिक नेतृत्व।'
    },
    services: {
      tag: 'नागरिक सेवाएं',
      heading: 'नागरिक सेवाएं',
      subtitle: 'एक ही स्थान से महानगरपालिका सेवाओं का उपयोग करें, शिकायत दर्ज करें और अपने आवेदनों की स्थिति ट्रैक करें।',
      availableHeading: 'उपलब्ध सेवाएं',
      upcomingHeading: 'आगामी सेवाएं',
      liveBadge: 'लाइव',
      comingSoonBadge: 'जल्द आ रहा है',
      openAction: 'सेवा खोलें',
      infoAction: 'स्थिति देखें',
      comingSoonTitle: 'सेवा जल्द आ रही है',
      comingSoonBody: 'यह सेवा अभी लाइव NWCMC बैकएंड API या पेमेंट गेटवे से जुड़ी नहीं है। यहाँ कोई ऑनलाइन भुगतान या प्रमाणपत्र जारी नहीं होता।',
      comingSoonAlt: 'इस सेवा से जुड़ी किसी भी नागरिक शिकायत के लिए आप ऑनलाइन शिकायत दर्ज कर सकते हैं।',
      closeModal: 'बंद करें',
      items: [
        { id: 'complaint-registration', icon: 'file', title: 'शिकायत पंजीकरण', description: 'फ़ोटो, वार्ड विवरण और आवाज़ के साथ नागरिक शिकायत दर्ज करें।', live: true, route: 'register' },
        { id: 'track-complaint', icon: 'search', title: 'शिकायत ट्रैक करें', description: 'आईडी द्वारा लाइव स्थिति, अधिकारी टिप्पणी और समाधान प्रमाण देखें।', live: true, route: 'track' },
        { id: 'property-tax', icon: 'home', title: 'संपत्ति कर', description: 'ऑनलाइन संपत्ति कर मूल्यांकन और भुगतान एकीकरण।', live: false },
        { id: 'water-tax', icon: 'droplet', title: 'जल कर', description: 'महानगरपालिका पानी बिल जानकारी और ऑनलाइन भुगतान।', live: false },
        { id: 'birth-certificate', icon: 'baby', title: 'जन्म प्रमाण पत्र', description: 'जन्म प्रमाण पत्र के लिए डिजिटल आवेदन और सत्यापन।', live: false },
        { id: 'death-certificate', icon: 'scroll', title: 'मृत्यु प्रमाण पत्र', description: 'मृत्यु प्रमाण पत्र अनुरोध और स्थिति ट्रैकिंग।', live: false },
        { id: 'marriage-certificate', icon: 'heart', title: 'विवाह प्रमाण पत्र', description: 'विवाह पंजीकरण और प्रमाण पत्र सेवा।', live: false },
        { id: 'trade-licence', icon: 'store', title: 'व्यापार लाइसेंस', description: 'व्यापार लाइसेंस जारी करने और नवीनीकरण की सेवा।', live: false },
        { id: 'fire-noc', icon: 'flame', title: 'फ़ायर NOC', description: 'अग्निशमन अनापत्ति प्रमाण पत्र आवेदन।', live: false },
        { id: 'rti-rts', icon: 'scale', title: 'RTI / RTS', description: 'सूचना का अधिकार एवं सेवा का अधिकार पोर्टल।', live: false },
        { id: 'e-tender', icon: 'briefcase', title: 'ई-निविदा', description: 'महानगरपालिका निविदा सूचनाएं और खरीद पोर्टल।', live: false },
        { id: 'orders-circulars', icon: 'newspaper', title: 'आदेश और परिपत्र', description: 'आधिकारिक आदेश, शासन निर्णय और परिपत्र।', live: false },
        { id: 'departments-officers', icon: 'building', title: 'विभाग एवं अधिकारी', description: 'सर्वर से लोड होने वाले महानगरपालिका विभाग देखें।', live: true, section: 'departments' },
        { id: 'citizen-helpdesk', icon: 'headset', title: 'नागरिक हेल्पडेस्क', description: 'नांदेड महानगरपालिका सहायक से नियमों और शिकायत स्थिति की जानकारी लें।', live: true, action: 'assistant' }
      ]
    },
    departmentsSection: {
      tag: 'विभाग',
      heading: 'महानगरपालिका विभाग निर्देशिका',
      subtitle: 'नांदेड महानगरपालिका संदर्भ API से प्राप्त लाइव विभाग सूची। शिकायत दर्ज करने के लिए किसी भी विभाग पर क्लिक करें।',
      subCategoriesLabel: 'उप-श्रेणियां',
      officerDirectoryNote: 'व्यक्तिगत अधिकारी संपर्क निर्देशिका: जल्द आ रहा है।',
      empty: 'सर्वर से कोई विभाग प्राप्त नहीं हुआ।'
    },
    infoSections: {
      rules: {
        tag: 'नियम एवं उपनियम',
        heading: 'महानगरपालिका नियम एवं सेवा दिशानिर्देश',
        body: 'शिकायत निवारण सर्वर सत्यापन, नागरिक पुष्टि, भूमिका-आधारित अधिकारी पहुँच और सक्रिय नीति नियमों के अनुसार चलता है। डाउनलोड योग्य उपनियम जल्द आ रहे हैं।',
        badge: 'जल्द आ रहा है'
      },
      rti: {
        tag: 'RTI / RTS',
        heading: 'सूचना का अधिकार एवं सेवा का अधिकार',
        body: 'ऑनलाइन RTI / RTS आवेदन आगामी संस्करण में जोड़े जाएंगे। तब तक आप नागरिक हेल्पडेस्क या शिकायत पंजीकरण का उपयोग कर सकते हैं।',
        badge: 'जल्द आ रहा है'
      },
      charter: {
        tag: 'नागरिक चार्टर',
        heading: 'नागरिक चार्टर',
        body: 'सेवा-स्तर समय-सीमा सक्रिय नीति इंजन द्वारा प्रबंधित की जाती है। डाउनलोड योग्य नागरिक चार्टर जल्द आ रहा है।',
        badge: 'जल्द आ रहा है'
      },
      notices: {
        tag: 'सूचनाएं एवं परिपत्र',
        heading: 'सार्वजनिक सूचनाएं, आदेश और परिपत्र',
        body: 'अभी कोई लाइव सार्वजनिक सूचना फ़ीड जुड़ा नहीं है। आधिकारिक आदेश प्रकाशित होने पर यहाँ दिखाई देंगे।',
        badge: 'जल्द आ रहा है'
      },
      tenders: {
        tag: 'ई-निविदाएं',
        heading: 'निविदाएं एवं खरीद',
        body: 'लाइव निविदा सूची जल्द आ रही है। इस पोर्टल पर कोई नकली निविदा डेटा नहीं दिखाया जाता।',
        badge: 'जल्द आ रहा है'
      }
    },
    floating: {
      railLabel: 'त्वरित नागरिक उपकरण',
      whatsapp: 'व्हाट्सऐप',
      whatsappTitle: 'व्हाट्सऐप हेल्पडेस्क — जल्द आ रहा है',
      whatsappBody: 'आधिकारिक NWCMC व्हाट्सऐप सेवा अभी जुड़ी नहीं है। कृपया नांदेड महानगरपालिका चैटबॉट या शिकायत पंजीकरण पोर्टल का उपयोग करें।',
      chatbot: 'सहायक',
      feedback: 'फ़ीडबैक',
      feedbackTitle: 'नागरिक फ़ीडबैक',
      feedbackBody: 'फ़ीडबैक को वास्तविक शिकायत रिकॉर्ड से जोड़ने के लिए अपनी शिकायत आईडी के साथ ट्रैक पेज खोलें और समाधान के बाद रेटिंग दें।',
      feedbackCta: 'शिकायत ट्रैक करें',
      accessibility: 'सुगम्यता',
      accessibilityTitle: 'सुगम्यता विकल्प',
      highContrast: 'उच्च कंट्रास्ट मोड',
      resetBtn: 'रीसेट करें'
    },
    footer: {
      disclaimer: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड — आपली महानगरपालिका, आपल्या सेवेसाठी। "जल्द आ रहा है" सेवाएं अभी लाइव नहीं हैं।'
    }
  },
  mr: {
    skipToMain: 'मुख्य मजकुराकडे जा',
    brandTitle: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड',
    brandSubtitle: 'नागरिक सेवा पोर्टल',
    utility: {
      govLabel: 'अधिकृत महानगरपालिका नागरिक सेवा पोर्टल',
      accessibilityBtn: 'सुगम्यता',
      fontDecrease: 'फॉन्ट आकार कमी करा',
      fontReset: 'फॉन्ट आकार मूळ करा',
      fontIncrease: 'फॉन्ट आकार वाढवा',
      darkMode: 'डार्क मोड',
      lightMode: 'लाइट मोड',
      themeToggleAria: 'डार्क किंवा लाइट मोड बदला',
      loginShortcut: 'नागरिक लॉगिन',
      staffShortcut: 'कर्मचारी पोर्टल'
    },
    search: {
      placeholder: 'सेवा, विभाग शोधा किंवा तक्रार आयडी टाका (उदा. NMC-2026-000001)',
      ariaLabel: 'नागरिक सेवा किंवा तक्रार आयडी शोधा',
      submitAria: 'शोधा',
      voiceAria: 'आवाजाद्वारे शोधा',
      voiceListening: 'ऐकत आहे… सेवेचे नाव बोला',
      voiceUnsupported: 'या ब्राउझरमध्ये व्हॉइस शोध उपलब्ध नाही. कृपया टाइप करून शोधा.',
      voiceError: 'आवाज ओळखता आला नाही. कृपया टाइप करून शोधा.',
      noResults: 'कोणतीही जुळणारी सेवा आढळली नाही. "तक्रार", "ट्रॅक", "मालमत्ता कर" किंवा "RTI" शोधा.',
      clearLabel: 'शोध पुसा',
      resultsLabel: 'शोध निकाल'
    },
    nav: {
      home: 'मुख्य पृष्ठ',
      about: 'आमच्याबद्दल',
      departments: 'विभाग',
      rules: 'नियम',
      services: 'नागरिक सेवा',
      rti: 'RTI',
      charter: 'नागरिक सनद',
      notices: 'सूचना',
      tenders: 'निविदा',
      contact: 'संपर्क'
    },
    hero: {
      badge: 'NWCMC · नांदेड वाघाळा शहर महानगरपालिका, नांदेड',
      title: 'वेगवान आणि पारदर्शक महापालिका सेवा व तक्रार निवारण',
      subtitle: 'मराठी, हिंदी आणि इंग्रजीमध्ये नागरिक तक्रारी नोंदवा, पुरावे अपलोड करा, थेट स्थिती तपासा आणि नांदेड वाघाळा शहर महानगरपालिका सेवा पहा.',
      buildingAlt: 'नांदेड वाघाळा शहर महानगरपालिका इमारत, नांदेड',
      primaryCta: 'तक्रार नोंदवा',
      secondaryCta: 'तक्रार ट्रॅक करा',
      tertiaryCta: 'नागरिक सेवा'
    },
    officials: {
      tag: 'महानगरपालिका नेतृत्व',
      heading: 'प्रमुख पदाधिकारी व नेतृत्व',
      subtitle: 'नांदेड वाघाळा शहरातील नागरिकांच्या सेवेसाठी कार्यरत सत्यापित लोकप्रतिनिधी आणि प्रशासकीय नेतृत्व.'
    },
    services: {
      tag: 'नागरिक सेवा',
      heading: 'नागरिक सेवा',
      subtitle: 'एकाच ठिकाणाहून महानगरपालिका सेवांचा लाभ घ्या, तक्रारी नोंदवा आणि तुमच्या अर्जांची स्थिती ट्रॅक करा.',
      availableHeading: 'उपलब्ध सेवा',
      upcomingHeading: 'आगामी सेवा',
      liveBadge: 'थेट',
      comingSoonBadge: 'लवकरच येत आहे',
      openAction: 'सेवा उघडा',
      infoAction: 'स्थिती पहा',
      comingSoonTitle: 'सेवा लवकरच येत आहे',
      comingSoonBody: 'ही सेवा अद्याप थेट NWCMC बॅकएंड API किंवा पेमेंट गेटवेशी जोडलेली नाही. येथे कोणतेही ऑनलाइन पेमेंट किंवा प्रमाणपत्र तयार केले जात नाही.',
      comingSoonAlt: 'या सेवेशी संबंधित नागरी तक्रारीसाठी आपण ऑनलाइन तक्रार नोंदवू शकता.',
      closeModal: 'बंद करा',
      items: [
        { id: 'complaint-registration', icon: 'file', title: 'तक्रार नोंदणी', description: 'फोटो, प्रभाग माहिती आणि आवाजासह नागरी तक्रार नोंदवा.', live: true, route: 'register' },
        { id: 'track-complaint', icon: 'search', title: 'तक्रार ट्रॅक करा', description: 'आयडीद्वारे थेट स्थिती, अधिकारी शेरा आणि निराकरण पुरावा पहा.', live: true, route: 'track' },
        { id: 'property-tax', icon: 'home', title: 'मालमत्ता कर', description: 'ऑनलाइन मालमत्ता कर माहिती आणि भरणा सुविधा.', live: false },
        { id: 'water-tax', icon: 'droplet', title: 'पाणी कर', description: 'महापालिका पाणी बिल चौकशी व ऑनलाइन भरणा.', live: false },
        { id: 'birth-certificate', icon: 'baby', title: 'जन्म प्रमाणपत्र', description: 'जन्म प्रमाणपत्रासाठी डिजिटल अर्ज व पडताळणी.', live: false },
        { id: 'death-certificate', icon: 'scroll', title: 'मृत्यू प्रमाणपत्र', description: 'मृत्यू प्रमाणपत्र अर्ज व स्थिती ट्रॅकिंग.', live: false },
        { id: 'marriage-certificate', icon: 'heart', title: 'विवाह प्रमाणपत्र', description: 'विवाह नोंदणी आणि प्रमाणपत्र सेवा.', live: false },
        { id: 'trade-licence', icon: 'store', title: 'व्यवसाय परवाना', description: 'व्यवसाय परवाना वितरण व नूतनीकरण सेवा.', live: false },
        { id: 'fire-noc', icon: 'flame', title: 'अग्निशमन ना-हरकत (Fire NOC)', description: 'अग्निशमन सुरक्षा ना-हरकत प्रमाणपत्र अर्ज.', live: false },
        { id: 'rti-rts', icon: 'scale', title: 'RTI / RTS', description: 'माहितीचा अधिकार आणि सेवा हक्क पोर्टल.', live: false },
        { id: 'e-tender', icon: 'briefcase', title: 'ई-निविदा', description: 'महापालिका निविदा सूचना व खरेदी पोर्टल.', live: false },
        { id: 'orders-circulars', icon: 'newspaper', title: 'आदेश व परिपत्रके', description: 'अधिकृत आदेश, शासन निर्णय आणि परिपत्रके.', live: false },
        { id: 'departments-officers', icon: 'building', title: 'विभाग व अधिकारी', description: 'सर्व्हरवरून लोड होणारे महानगरपालिका विभाग पहा.', live: true, section: 'departments' },
        { id: 'citizen-helpdesk', icon: 'headset', title: 'नागरिक मदत कक्ष', description: 'नांदेड महानगरपालिका सहाय्यकाकडून नियम व तक्रार स्थितीची माहिती घ्या.', live: true, action: 'assistant' }
      ]
    },
    departmentsSection: {
      tag: 'विभाग',
      heading: 'महानगरपालिका विभाग निर्देशिका',
      subtitle: 'नांदेड महानगरपालिका संदर्भ API मधून प्राप्त थेट विभाग यादी. तक्रार नोंदवण्यासाठी विभागावर क्लिक करा.',
      subCategoriesLabel: 'उप-प्रकार',
      officerDirectoryNote: 'वैयक्तिक अधिकारी संपर्क निर्देशिका: लवकरच येत आहे.',
      empty: 'सर्व्हरवरून कोणताही विभाग मिळाला नाही.'
    },
    infoSections: {
      rules: {
        tag: 'नियम व उपनियम',
        heading: 'महानगरपालिका नियम व सेवा मार्गदर्शक सूचना',
        body: 'तक्रार निवारण प्रक्रिया सर्व्हर पडताळणी, नागरिक पुष्टीकरण, भूमिका-आधारित अधिकारी प्रवेश आणि सक्रिय धोरण नियमांनुसार चालते. डाउनलोड करण्यायोग्य उपनियम लवकरच येत आहेत.',
        badge: 'लवकरच येत आहे'
      },
      rti: {
        tag: 'RTI / RTS',
        heading: 'माहितीचा अधिकार व सेवा हक्क',
        body: 'ऑनलाइन RTI / RTS अर्ज पुढील टप्प्यात जोडले जातील. तोपर्यंत आपण नागरिक मदत कक्ष किंवा तक्रार नोंदणी वापरू शकता.',
        badge: 'लवकरच येत आहे'
      },
      charter: {
        tag: 'नागरिक सनद',
        heading: 'नागरिक सनद',
        body: 'सेवा-स्तर कालावधी सक्रिय धोरण प्रणालीद्वारे नियंत्रित केला जातो. डाउनलोड करण्यायोग्य नागरिक सनद लवकरच येत आहे.',
        badge: 'लवकरच येत आहे'
      },
      notices: {
        tag: 'सूचना व परिपत्रके',
        heading: 'सार्वजनिक सूचना, आदेश आणि परिपत्रके',
        body: 'सध्या कोणतीही थेट सार्वजनिक सूचना यादी जोडलेली नाही. अधिकृत आदेश प्रसिद्ध झाल्यावर येथे दिसतील.',
        badge: 'लवकरच येत आहे'
      },
      tenders: {
        tag: 'ई-निविदा',
        heading: 'निविदा व खरेदी',
        body: 'थेट निविदा यादी लवकरच येत आहे. या पोर्टलवर कोणताही बनावट निविदा तपशील दाखवला जात नाही.',
        badge: 'लवकरच येत आहे'
      }
    },
    floating: {
      railLabel: 'त्वरित नागरिक साधने',
      whatsapp: 'व्हॉट्सॲप',
      whatsappTitle: 'व्हॉट्सॲप मदत कक्ष — लवकरच येत आहे',
      whatsappBody: 'अधिकृत NWCMC व्हॉट्सॲप सेवा अद्याप जोडलेली नाही. कृपया नांदेड महानगरपालिका चॅटबॉट किंवा तक्रार नोंदणी पोर्टलचा वापर करा.',
      chatbot: 'सहाय्यक',
      feedback: 'अभिप्राय',
      feedbackTitle: 'नागरिक अभिप्राय',
      feedbackBody: 'अभिप्राय खऱ्या तक्रार नोंदीशी जोडण्यासाठी आपला तक्रार आयडी वापरून ट्रॅक पृष्ठ उघडा आणि निराकरणानंतर रेटिंग द्या.',
      feedbackCta: 'तक्रार ट्रॅक करा',
      accessibility: 'सुगम्यता',
      accessibilityTitle: 'सुगम्यता पर्याय',
      highContrast: 'उच्च कॉन्ट्रास्ट मोड',
      resetBtn: 'रीसेट करा'
    },
    footer: {
      disclaimer: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड — आपली महानगरपालिका, आपल्या सेवेसाठी. "लवकरच येत आहे" सेवा अद्याप थेट सुरू नाहीत.'
    }
  }
};

export function getHomepagePortalText(language = 'English') {
  if (language === 'Hindi' || language === 'hi') return HOMEPAGE_PORTAL_TEXT.hi;
  if (language === 'Marathi' || language === 'mr') return HOMEPAGE_PORTAL_TEXT.mr;
  return HOMEPAGE_PORTAL_TEXT.en;
}
