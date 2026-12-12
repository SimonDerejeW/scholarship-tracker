import { BackLink, PageLede, PageTitle } from "@/components/board";
import { addProgramme, findInCatalog } from "@/server/catalog-actions";
import { ProgrammeForm } from "../../forms";

export default function NewProgrammePage() {
  return (
    <>
      <BackLink href="/catalog">Catalog</BackLink>
      <PageTitle className="mt-2">Add a Programme</PageTitle>
      <PageLede>
        Add it to the Catalog for everyone in the circle, or keep it Private, just for you. You
        can add its Deadlines and Requirements next.
      </PageLede>
      <ProgrammeForm
        action={addProgramme}
        submitLabel="Add Programme"
        findMatches={findInCatalog.bind(null, "programme")}
        chooseVisibility
      />
    </>
  );
}
