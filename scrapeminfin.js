const puppeteer = require('puppeteer');
const fs = require("fs").promises;

(async () => {
    const [inputFile, outputFile] = process.argv.slice(2);
    const browser = await puppeteer.launch({
        defaultViewport: null,
        args: ['--start-maximized']
    });
    const input = await fs.readFile(inputFile, { encoding: "utf16le" });
    const [date, bankInputLines, currencyInputLines] = input.split(";;").map(chunk => chunk.trim().split(/(\r?\n)+/g));
    const bankNames = bankInputLines.map(bankName => bankName.toUpperCase());
    const currencyNames = currencyInputLines.map(currencyName => currencyName.toUpperCase());
    const results = {};
    for (const currency of currencyNames) {
        results[currency] = {};
    }
    await Promise.all(currencyNames.map(async currency => {
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/78.0.3904.108 Safari/537.36');
        await page.goto(`https://minfin.com.ua/ua/currency/banks/${currency.toLowerCase()}/${date}/`);
        const rows = await page.$$("#smTable tbody > tr");
        for (const row of rows) {
            const bankName = await row.$eval("td.mfcur-table-bankname", el => el.textContent.trim().toUpperCase());
            if (bankNames.includes(bankName)) {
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
