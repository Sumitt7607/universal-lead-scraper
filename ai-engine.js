/**
 * LeadSphere™ AI Sales & Outreach Intelligence Engine
 * Features Groq LPU Ultra-Fast LLM Inference with instant fallback.
 */

const https = require('https');

const GROQ_DEFAULT_MODEL = process.env.GROQ_MODEL || 'qwen/qwen3.8-27b';

/**
 * Calculates deep ICP (Ideal Customer Profile) and Lead Quality score
 * with strategic strengths and vulnerabilities.
 */
function analyzeLeadIntelligence(lead, offering = '') {
    const name = String(lead.Name || lead.Business || 'Business').trim();
    const category = String(lead.Category || 'Local Business').trim();
    const city = String(lead.City || '').trim();
    const phone = String(lead.Phone || '').trim();
    const email = String(lead.Email || '').trim();
    const website = String(lead.Website || '').trim();
    const rating = parseFloat(lead.Rating) || 0;
    const reviews = parseInt(lead.ReviewCount || lead.Reviews, 10) || 0;

    let score = 50;
    const strengths = [];
    const vulnerabilities = [];
    let angle = '';

    if (phone) {
        score += 15;
        strengths.push('Verified direct phone contact available for immediate outreach');
    } else {
        score -= 10;
        vulnerabilities.push('No direct phone number listed on public profile');
    }

    if (email) {
        score += 15;
        strengths.push(`Direct verified email contact (${email})`);
    }

    if (website) {
        score += 10;
        strengths.push('Active web domain indicating ongoing digital presence');
        angle = `Conversion rate optimization & local scaling: Help them capture more high-value inquiries from their existing web traffic.`;
    } else {
        score += 5;
        vulnerabilities.push('No official website or direct booking link detected on profile');
        angle = `High-converting opportunity: Pitch a modern, mobile-first landing page with online booking to capture search traffic currently lost to competitors.`;
    }

    if (rating >= 4.5 && reviews >= 30) {
        score += 15;
        strengths.push(`Strong customer trust authority (${rating}★ across ${reviews} Google reviews)`);
        if (!website) {
            angle = `High social proof (${rating}★, ${reviews} reviews) with zero digital storefront: Monetize their reputation with a branded booking portal.`;
        }
    } else if (rating > 0 && rating < 4.2) {
        vulnerabilities.push(`Sub-optimal review rating (${rating}★) that may deter prospective clients`);
        angle = `Reputation management angle: Automate 5-star customer review collection via WhatsApp to outrank local competitors.`;
    } else if (reviews < 10) {
        vulnerabilities.push('Low review volume compared to regional market average');
        angle = `Local SEO & Google Maps optimization angle: Build review velocity and local map pack dominance.`;
    }

    score = Math.min(99, Math.max(25, score));

    let tier = 'Standard Lead';
    let tierBadge = 'tier-standard';
    if (score >= 85) {
        tier = '🔥 High-Intent Priority Target';
        tierBadge = 'tier-high';
    } else if (score >= 70) {
        tier = '⭐ Solid ICP Match';
        tierBadge = 'tier-medium';
    } else {
        tier = '⚠️ Low Digital Footprint';
        tierBadge = 'tier-low';
    }

    if (!angle) {
        angle = `Direct local B2B partnership proposition tailored for ${category} providers in ${city || 'the area'}.`;
    }

    return {
        score,
        tier,
        tierBadge,
        strengths,
        vulnerabilities,
        strategicAngle: angle,
        hasWebsite: Boolean(website),
        hasPhone: Boolean(phone),
        hasEmail: Boolean(email),
        cleanPhone: phone.replace(/[^0-9+]/g, '')
    };
}

/**
 * Queries Groq Cloud API for ultra-fast LLM generation
 */
function queryGroqApi(payload, apiKey) {
    return new Promise((resolve, reject) => {
        const bodyStr = JSON.stringify(payload);
        const req = https.request('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            timeout: 10000,
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(bodyStr)
            }
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    try {
                        resolve(JSON.parse(data));
                    } catch (e) {
                        reject(new Error('Invalid JSON from Groq'));
                    }
                } else {
                    reject(new Error(`Groq API returned ${res.statusCode}: ${data}`));
                }
            });
        });

        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Groq request timed out'));
        });

        req.on('error', reject);
        req.write(bodyStr);
        req.end();
    });
}

/**
 * Generates outreach using Groq live LLM
 */
async function generateGroqOutreach(lead, intel, options = {}) {
    const apiKey = options.apiKey || process.env.GROQ_API_KEY;
    if (!apiKey) return null;

    const name = String(lead.Name || lead.Business || 'Business Owner').trim();
    const category = String(lead.Category || 'Business').trim();
    const city = String(lead.City || '').trim();
    const offering = options.offering || 'high-converting website design, local SEO, and WhatsApp automated booking';
    const tone = options.tone || 'professional';
    const website = lead.Website ? `Website: ${lead.Website}` : 'Has NO website';
    const rating = lead.Rating ? `Rating: ${lead.Rating} stars (${lead.ReviewCount || lead.Reviews || 0} reviews)` : '';

    const systemPrompt = `You are an elite B2B sales strategist and copywriter. You write hyper-personalized cold outreach that achieves high response rates. Tone: ${tone}. Respond with valid JSON ONLY.`;

    const userPrompt = `Generate a high-converting sales outreach kit for:
Business Name: ${name}
Category: ${category}
Location: ${city || 'Local Area'}
${rating}
${website}
Our Service/Offering: ${offering}

Return JSON with exact keys:
{
  "strategicAngle": "1-2 sentences on why this prospect will buy and the specific bottleneck to pitch",
  "subjectLines": ["Subject 1", "Subject 2", "Subject 3"],
  "coldEmailBody": "Personalized 3-4 paragraph cold email pitch",
  "whatsappText": "Punchy 3-line WhatsApp pitch with bold text highlights (*like this*) and clear CTA",
  "callOpener": "10-second pattern interrupt opener for cold call",
  "callHook": "30-second value hook connecting their current status to our solution",
  "callCTA": "Frictionless next step ask"
}`;

    const completion = await queryGroqApi({
        model: GROQ_DEFAULT_MODEL,
        response_format: { type: 'json_object' },
        messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
        ],
        temperature: 0.65,
        max_tokens: 900
    }, apiKey);

    const contentStr = completion.choices && completion.choices[0] && completion.choices[0].message && completion.choices[0].message.content;
    if (!contentStr) throw new Error('No content from Groq');

    const parsed = JSON.parse(contentStr);
    const cleanPhone = intel.cleanPhone;
    const whatsappUrl = cleanPhone 
        ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(parsed.whatsappText || '')}`
        : `https://wa.me/?text=${encodeURIComponent(parsed.whatsappText || '')}`;

    if (parsed.strategicAngle) {
        intel.strategicAngle = parsed.strategicAngle;
    }

    return {
        aiPowered: true,
        aiModel: GROQ_DEFAULT_MODEL,
        intelligence: intel,
        coldEmail: {
            subjectLines: Array.isArray(parsed.subjectLines) && parsed.subjectLines.length ? parsed.subjectLines : [
                `Quick question regarding ${name}`,
                `Opportunity for ${name} in ${city || 'your area'}`
            ],
            selectedSubject: Array.isArray(parsed.subjectLines) && parsed.subjectLines[0] ? parsed.subjectLines[0] : '',
            body: parsed.coldEmailBody || ''
        },
        whatsapp: {
            text: parsed.whatsappText || '',
            url: whatsappUrl,
            phoneNumber: cleanPhone
        },
        callScript: {
            opener: parsed.callOpener || `“Hi, my name is [Your Name] — quick 30-second call regarding ${name} in ${city || 'the area'}...”`,
            hook: parsed.callHook || `“We help ${category.toLowerCase()} businesses implement ${offering}...”`,
            callToAction: parsed.callCTA || `“Would you be open to a 2-minute video breakdown this week?”`,
            objections: [
                {
                    objection: "“We already have an agency / website.”",
                    response: "“Completely understand! We actually specialize in conversion automation. If I send a 2-minute video comparison, you can see if your current team can implement the ideas.”"
                },
                {
                    objection: "“Not interested right now.”",
                    response: "“Understood! Would it be okay if I send a quick 2-line note on WhatsApp so you have my contact if anything changes?”"
                },
                {
                    objection: "“How much does it cost?”",
                    response: "“Everything is customized based on whether you need direct booking or full client acquisition, and it's designed to pay for itself with the first 2-3 new clients. Let's look at fit first.”"
                }
            ]
        }
    };
}

/**
 * Heuristic fallback outreach generator
 */
function generateHeuristicOutreach(lead, intel, options = {}) {
    const name = String(lead.Name || lead.Business || 'Business Owner').trim();
    const category = String(lead.Category || 'business').trim();
    const city = String(lead.City || '').trim();
    const locationStr = city ? `in ${city}` : 'locally';
    const rating = parseFloat(lead.Rating) || 0;
    const reviews = parseInt(lead.ReviewCount || lead.Reviews, 10) || 0;
    const tone = options.tone || 'professional';
    const offering = options.offering || 'business growth & automated client acquisition systems';

    let subjectLines = [];
    let emailBody = '';

    if (intel.hasWebsite) {
        subjectLines = [
            `Quick observation about ${name}'s web traffic ${locationStr}`,
            `Idea to scale inquiries for ${name}`,
            `${category} growth in ${city || 'your area'} (quick question)`
        ];

        emailBody = `Hi ${name} Team,\n\nI came across ${name} while looking at top ${category.toLowerCase()} providers ${locationStr}${rating > 0 ? ` and noticed your solid ${rating}★ reputation` : ''}.\n\nYou clearly have great service quality in place. However, looking at the competitive landscape in ${city || 'the market'}, many local ${category.toLowerCase()} businesses are currently leaving 20-30% of high-intent search traffic on the table due to unoptimized mobile conversion funnels and slow follow-ups.\n\nWe specialize in helping established ${category.toLowerCase()} companies implement ${offering}.\n\nWould you be open to a 3-minute video showing 2 specific opportunities we spotted for ${name} to attract more consistent clients this month?\n\nBest regards,\n[Your Name]\n[Your Company / Contact]`;
    } else {
        subjectLines = [
            `Missing website for ${name} (${city || 'Google Maps'})`,
            `Quick question regarding ${name}'s Google Maps profile`,
            `${rating ? `${rating}★ rating on Google` : `Top ${category}`} — quick question for ${name}`
        ];

        emailBody = `Hi ${name} Team,\n\nI was browsing Google Maps for leading ${category.toLowerCase()} businesses ${locationStr} and noticed ${name}${reviews > 0 ? ` has an impressive ${reviews} customer reviews` : ''}.\n\nHowever, I noticed that your profile currently does not link to an official website or direct booking portal. When potential clients search on Google, over 65% skip directly to competitors that allow them to view packages, pricing, or book instantly online.\n\nWe help local businesses set up high-converting, mobile-ready digital storefronts with automated client messaging.\n\nCould I send over a quick 2-minute mock-up of how an automated booking page would look for ${name}? No strings attached.\n\nWarm regards,\n[Your Name]\n[Your Company / Contact]`;
    }

    const cleanPhone = intel.cleanPhone;
    let whatsappText = '';

    if (tone === 'casual') {
        whatsappText = `Hey team *${name}*! 👋 Saw your profile on Google Maps ${locationStr}. Really love what you guys are doing with ${category.toLowerCase()}${rating >= 4.5 ? ` (${rating}★!)` : ''}.\n\nQuick question: Are you guys currently taking on new clients this month? We help ${category.toLowerCase()} owners get more direct bookings using *${offering}*. Would love to share a quick 1-min idea if you're open to it!`;
    } else if (tone === 'roi') {
        whatsappText = `Hello *${name}*, quick question for the owner or manager. We're currently working with top ${category.toLowerCase()} businesses ${locationStr} to increase monthly customer appointments through *${offering}*.\n\nWe noticed a couple of quick optimizations on your Google presence that could drive 15-25 additional direct calls each month. Are you open to a 2-minute overview?`;
    } else {
        whatsappText = `Hello Team *${name}*,\n\nI came across your business listing while researching top-rated ${category.toLowerCase()} services in ${city || 'your area'}.\n\nWe specialize in *${offering}* for established businesses. We put together a brief proposal on how ${name} can capture more high-intent local inquiries.\n\nCould I share a quick 2-minute link with the owner or manager?`;
    }

    const whatsappUrl = cleanPhone 
        ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(whatsappText)}`
        : `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

    const callScript = {
        opener: `“Hi, good morning! My name is [Your Name]. I know I caught you in the middle of a busy day, but this is a quick 30-second call regarding your ${category} listings in ${city || 'the area'} — do you have half a minute?”`,
        hook: `“I was checking Google Maps for ${category.toLowerCase()} businesses ${locationStr} and noticed ${name}${rating >= 4.0 ? ` has fantastic reviews (${rating} stars)` : ' is active in the area'}. The reason for my call is that we help ${category.toLowerCase()} owners implement ${offering} to convert more local searchers into booked appointments.”`,
        callToAction: `“I'm not trying to sell you anything right now — I'd just love to send you a 2-minute video breakdown of how we're doing this for similar businesses. What is the best email or WhatsApp number to forward that to?”`,
        objections: [
            {
                objection: "“We already have someone handling our marketing / website.”",
                response: "“That's completely fine! Most of the top companies we work with already had an agency. We actually specialize specifically in conversion automation and local Google Maps capture. If I send a 2-minute comparison, you can pass it to your current team to see if it helps.”"
            },
            {
                objection: "“We are not interested right now / too busy.”",
                response: "“Totally understand you're busy running the business! That's actually why I wanted to be respectful of your time. Would it be okay if I drop a short 3-line note on WhatsApp, and you can take a look whenever you have 60 seconds?”"
            },
            {
                objection: "“How much does it cost?”",
                response: "“Everything is customized based on whether you just need direct booking or full client acquisition, but our systems are designed to pay for themselves within the first 2-3 new clients. Let's look at whether it makes sense for your setup first.”"
            }
        ]
    };

    return {
        aiPowered: false,
        intelligence: intel,
        coldEmail: {
            subjectLines,
            selectedSubject: subjectLines[0],
            body: emailBody
        },
        whatsapp: {
            text: whatsappText,
            url: whatsappUrl,
            phoneNumber: cleanPhone
        },
        callScript
    };
}

/**
 * Main entrance for contextual outreach generation:
 * Attempts Groq live LLM if key is present, falls back seamlessly to heuristics.
 */
async function generateContextualOutreach(lead, options = {}) {
    const intel = analyzeLeadIntelligence(lead, options.offering);
    const apiKey = options.apiKey || process.env.GROQ_API_KEY;

    if (apiKey) {
        try {
            const groqResult = await generateGroqOutreach(lead, intel, options);
            if (groqResult) return groqResult;
        } catch (err) {
            console.warn('[AI Engine] Groq API call failed, falling back to heuristic engine:', err.message);
        }
    }

    return generateHeuristicOutreach(lead, intel, options);
}

/**
 * Natural Language Prompt Parser
 */
function parseNaturalPrompt(prompt) {
    if (!prompt || typeof prompt !== 'string') {
        return { business: '', city: '', mode: 'quick' };
    }

    const text = prompt.trim();
    let cleaned = text
        .replace(/^(find|search|get|scrape|extract|show|look for|list)\s+/i, '')
        .replace(/\s+(please|thanks|now|fast)$/i, '');

    let mode = 'quick';
    if (/deep|thorough|all|every|maximum|max|full|complete/i.test(cleaned)) {
        mode = 'deep';
    }

    let minRating = 0;
    const ratingMatch = cleaned.match(/(\d(?:\.\d)?)\s*\+?\s*(?:star|stars|rating)/i);
    if (ratingMatch) {
        minRating = parseFloat(ratingMatch[1]) || 0;
        cleaned = cleaned.replace(ratingMatch[0], '');
    }

    let business = '';
    let city = '';

    const locationPattern = /^(.*?)\s+(?:in|near|at|around|for|across)\s+([a-zA-Z0-9\s,.-]+)$/i;
    const match = cleaned.match(locationPattern);

    if (match) {
        business = match[1].trim();
        city = match[2].trim();
    } else {
        const parts = cleaned.split(/,\s*/);
        if (parts.length >= 2) {
            business = parts[0].trim();
            city = parts.slice(1).join(', ').trim();
        } else {
            business = cleaned;
            city = '';
        }
    }

    business = business.replace(/^(top|best|popular|rated|verified)\s+/i, '').trim();
    business = business.replace(/\s+(with|having|that have)\s+.*$/i, '').trim();
    city = city.replace(/\s+(with|having|that have)\s+.*$/i, '').trim();

    return {
        business: business || cleaned,
        city: city || '',
        mode,
        minRating,
        originalPrompt: text
    };
}

module.exports = {
    analyzeLeadIntelligence,
    generateContextualOutreach,
    parseNaturalPrompt
};
