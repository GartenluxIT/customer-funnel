const items = [
  "Leads per kanaal",
  "Showroomafspraken",
  "Conversieratio's",
  "Marketingkosten",
  "Cost per Lead (CPL)",
  "Cost per Appointment (CPA)",
  "Omzet en orderintake",
  "Return on Advertising Spend (ROAS)",
  "Customer Acquisition Cost (CAC)",
  "Prestaties per land (Nederland en Duitsland)",
  "Prestaties per marketingkanaal (SEO, SEA, Meta, e-mailmarketing, etc.)",
];

const platforms = ["Meta", "Google", "HubSpot", "Thinkwise"];

export default function ToDoPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <h1 className="text-2xl font-semibold text-gray-900">To Do</h1>
      <div className="mt-6 overflow-x-auto rounded-xl border border-gray-200 bg-surface shadow-sm">
        <table className="min-w-[42rem] w-full border-collapse text-left text-sm">
          <thead className="bg-gray-50 text-gray-700">
            <tr>
              <th scope="col" className="px-5 py-3 font-semibold">Onderwerp</th>
              {platforms.map((platform) => (
                <th key={platform} scope="col" className="px-4 py-3 text-center font-semibold">
                  {platform}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 text-gray-700">
            {items.map((item) => (
              <tr key={item}>
                <th scope="row" className="px-5 py-4 font-medium">{item}</th>
                {platforms.map((platform) => (
                  <td key={platform} className="px-4 py-4 text-center">
                    <input
                      type="checkbox"
                      aria-label={`${platform} controleren voor ${item}`}
                      className="size-4 rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}