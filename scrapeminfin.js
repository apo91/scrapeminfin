const puppeteer = require('puppeteer');
const fs = require("fs").promises;

(async () => {
    const [inputFile, outputFile] = process.argv.slice(2);
    const browser = await puppeteer.launch({
        defaultViewport: null,
        args: ['--start-maximized']
    });
    const input = await fs.readFile(inputFile, { encoding: "utf16le" });
    const inputLines = input.split(/(\r?\n)+/g);
    const date = inputLines[0];
    const bankNames = inputLines.slice(1).map(name => name.toUpperCase());
    const results = { usd: {}, eur: {} };
    await Promise.all(["usd", "eur"].map(async currency => {
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/78.0.3904.108 Safari/537.36');
        await page.goto(`https://minfin.com.ua/ua/currency/banks/${currency}/${date}/`);
        const rows = await page.$$("#smTable tbody > tr");
        for (const row of rows) {
            const bankName = await row.$eval("td.mfcur-table-bankname", el => el.textContent.trim());
            if (bankNames.includes(bankName.toUpperCase())) {
                const buyPrice = await row.$eval("td:nth-child(2)", el => el.textContent.trim());
                const sellPrice = await row.$eval("td:nth-child(4)", el => el.textContent.trim());
                results[currency][bankName] = [buyPrice, sellPrice];
            }
        }
    }));
    console.log(JSON.stringify(results));
    await fs.writeFile(outputFile, JSON.stringify(results), {
        encoding: "utf16le"
    });
    await browser.close();
})();
