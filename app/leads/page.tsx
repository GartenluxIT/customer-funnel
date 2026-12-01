import { getLeads, getAllLeads } from "@/lib/hubspot";

export default async function LeadsPage() {
    const leads = await getLeads();
    const allLeads = await getAllLeads();

    return (
        <main className="mx-auto w-full max-w-6xl px-6 py-8">
            <h1 className="text-2xl font-semibold">hoeveelheid Leads ({allLeads.length})</h1>
            {/* <table>
                <tbody>
                    {allLeads.map((lead: any) => (
                        <tr key={lead.id}>
                            <td>{lead.properties.firstname} {lead.properties.lastname}</td>
                            <td>{lead.properties.email}</td>
                        </tr>
                    ))}
                </tbody>
            </table> */}
        </main>
    );
}