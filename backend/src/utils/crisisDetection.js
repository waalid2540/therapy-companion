// Crisis detection keywords and phrases
const crisisKeywords = {
  en: [
    'kill myself',
    'suicide',
    'suicidal',
    'end my life',
    'want to die',
    'better off dead',
    'no reason to live',
    'can\'t go on',
    'self-harm',
    'hurt myself',
    'cutting myself',
    'overdose',
    'jump off',
    'hang myself'
  ],
  so: [
    'is dilo',
    'is dili',
    'dhimasho',
    'nafteyda dili',
    'rabaa inaan dhinto'
  ],
  ar: [
    'انتحار',
    'أقتل نفسي',
    'أريد أن أموت',
    'لا معنى للحياة',
    'إيذاء نفسي'
  ]
};

// Flatten all keywords
const allKeywords = Object.values(crisisKeywords).flat();

const detectCrisis = (message) => {
  const lowerMessage = message.toLowerCase();

  for (const keyword of allKeywords) {
    if (lowerMessage.includes(keyword.toLowerCase())) {
      return {
        isCrisis: true,
        matchedKeyword: keyword
      };
    }
  }

  return { isCrisis: false };
};

const getCrisisResources = (language = 'en') => {
  const resources = {
    en: `
🆘 CRISIS RESOURCES:
• International: Befrienders Worldwide - befrienders.org
• USA: 988 Suicide & Crisis Lifeline (call/text 988)
• UK: Samaritans - 116 123
• Somalia: Contact local health services or hospital

Remember: You matter. Help is available 24/7.`,

    so: `
🆘 KHEYRAADKA XAALADAHA DEGDEGA AH:
• Caalamiga: Befrienders Worldwide - befrienders.org
• Soomaaliya: La xiriir adeegyada caafimaadka maxalliga ah

Xusuusnow: Adigu muhiim ayaad tahay. Caawimaad ayaa la heli karaa 24/7.`,

    ar: `
🆘 موارد الأزمات:
• دولي: Befrienders Worldwide - befrienders.org
• تذكر: أنت مهم. المساعدة متاحة على مدار الساعة.`
  };

  return resources[language] || resources.en;
};

module.exports = { detectCrisis, getCrisisResources };
