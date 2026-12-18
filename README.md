# Holidays maximiser

Hackathon 2026 project.

Enter your annual leave allowance, company perks and fixed commitments (like
weddings). The app maps your bank holidays and finds where a few days of leave
unlock long breaks, with estimated trip costs per destination and an HTML export
of the plan (open it in a browser to print or save as PDF). You can also ask the
optimiser for a mix of short and long breaks, e.g. two of each.

## Running locally

```sh
npm run dev
```

You will need npm installed.

## Layout

- `src/App.jsx` – the app UI and optimisation logic
- `src/bankHolidays.js` – public holiday data by country/region
- `src/holidays.js` – destinations and relative cost factors
- `src/report.js` – standalone HTML export of the plan

Built with React, Vite and Tailwind CSS.
