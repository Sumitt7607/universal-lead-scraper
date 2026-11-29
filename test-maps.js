const puppeteer = require('puppeteer');

(async () => {
  try {
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
    });
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    const query = 'Architect & Civil Engineer in Malviya Nagar (South Delhi) South Delhi Delhi Saket (South Delhi) South Delhi Delhi Saket (South Delhi) 110017';
    const url = 'https://www.google.com/maps/search/' + encodeURIComponent(query);
    console.log('Visiting:', url);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await new Promise(r => setTimeout(r, 4000));
    
    console.log('Title:', await page.title());
    const feed = await page.$('div[role="feed"]');
    console.log('Has feed:', !!feed);
    
    const links = await page.$$eval('a.hfpxzc, a[href*="/maps/place/"]', els => els.map(e => e.href));
    console.log('Found links:', links.length);
    if (links.length > 0) {
      console.log('First link:', links[0].slice(0, 80));
    } else {
      const body = await page.evaluate(() => document.body.innerText.slice(0, 300));
      console.log('Body snippet:', body.replace(/\s+/g, ' '));
    }
    
    await browser.close();
  } catch (err) {
    console.error('Error:', err.message);
  }
})();
