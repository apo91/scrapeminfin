// Input file format:
/*
<Year>
<Month>

<Bank Name 1>
<Bank Name 2>
...
<Bank Name N>

<Currency 1>
<Currency 2>
...
<Currency N>
*/

const puppeteer = require("puppeteer");
const fs = require("fs").promises;

const min = (a, b) =>
    a > b ? b : a;

const getTomorrowDate = () => {
    const date = new Date(new Date().toDateString());
    date.setDate(date.getDate() + 1);
    return date;
};

(async () => {
    const [inputFile, outputFile] = process.argv.slice(2);
    const browser = await puppeteer.launch({
        // headless: false,
        defaultViewport: null,
        args: ["--start-maximized"]
    });
    const input = await fs.readFile(inputFile, { encoding: "utf16le" });
    console.log("input splited: ", input.split(/(\r?\n\r?\n)+/g));
    const [[year, month], bankInputLines, currencyInputLines] = input
        .split(/(?:\r?\n\r?\n)+/g)
        .map(chunk => chunk.trim().split(/(?:\r?\n)+/g));
    const bankNames = bankInputLines.map(bankName => bankName.toUpperCase());
    const currencyNames = currencyInputLines.map(currencyName => currencyName.toUpperCase());
    let existingResults;
    try {
        console.log("Trying to open existing results file...");
        existingResults = JSON.parse(await fs.readFile(outputFile, { encoding: "utf16le" }));
    } catch (err) {
        console.log("File doesn't exist, must be first scraper run");
        existingResults = {};
    }
    const results = existingResults;
    results[year] = results[year] || {};
    results[year][month] = results[year][month] || {};
    const sessionResults = results[year][month];
    const datesToScrape = [];
    const startDate = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const endDate = min(getTomorrowDate(),
        (+month) < 12
            ? new Date(year, month, 1, 0, 0, 0, 0)
            : new Date(year + 1, 0, 1, 0, 0, 0, 0));
    console.log("Start date: ", `${year}-${month}-1`, startDate);
    console.log("End date: ", endDate);
    for (const date = startDate; date < endDate; date.setDate(date.getDate() + 1)) {
        const paddedMonth = `${date.getMonth() + 1}`.padStart(2, "0");
        const paddedDate = `${date.getDate()}`.padStart(2, "0");
        const dateToScrape = `${date.getFullYear()}-${paddedMonth}-${paddedDate}`;
        if (!sessionResults[dateToScrape]) {
            datesToScrape.push(dateToScrape);
            sessionResults[dateToScrape] = {};
        }
    }
    for (const currency of currencyNames) {
        for (const dateToScrape of datesToScrape) {
            sessionResults[dateToScrape][currency] = {};
        }
    }
    for (let i = 0; i < datesToScrape.length; i += 3) {
        await Promise.all(datesToScrape.slice(i, i + 3).map(date =>
            Promise.all(currencyNames.map(async currency => {
                console.log(`Scraping ${date}/${currency}...`);
                const page = await browser.newPage();
                await page.setUserAgent("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/78.0.3904.108 Safari/537.36");
                await page.goto(`https://minfin.com.ua/ua/currency/banks/${currency.toLowerCase()}/${date}/`);
                const rows = await page.$$("#smTable tbody > tr");
                for (const row of rows) {
                    const bankName = await row.$eval("td.mfcur-table-bankname", el => el.textContent.trim().toUpperCase());
                    if (bankNames.includes(bankName)) {
                        const buyPrice = await row.$eval("td:nth-child(2)", el => el.textContent.trim());
                        const sellPrice = await row.$eval("td:nth-child(4)", el => el.textContent.trim());
                        sessionResults[date][currency][bankName] = [buyPrice, sellPrice];
                    }
                }
                console.log(`Done scraping ${date}/${currency}`);
                await page.close();
            }))
        ));
    }
    console.log(JSON.stringify(results));
    await fs.writeFile(outputFile, JSON.stringify(results), {
        encoding: "utf16le"
    });
    await browser.close();
})();
