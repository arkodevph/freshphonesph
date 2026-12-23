-- CEO/legacy Owner receive COO operational authority, retaining their identity.
ALTER TABLE "User" DROP CONSTRAINT "User_confidential_hr_eligible";
ALTER TABLE "User" ADD CONSTRAINT "User_confidential_hr_eligible"
CHECK (NOT "hrConfidentialAccess" OR (role IN ('CEO', 'OWNER', 'COO', 'HR_PAYROLL') AND active));

CREATE OR REPLACE FUNCTION operations_monitor_reader() RETURNS BOOLEAN LANGUAGE sql STABLE
  SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (SELECT 1 FROM public."User" u WHERE u.id = operations_monitor_actor()
    AND u.active AND u.role IN ('CEO', 'OWNER', 'COO', 'SYSTEM_ADMIN', 'OPERATIONS_COORDINATOR'));
$$;
CREATE OR REPLACE FUNCTION operations_monitor_coo() RETURNS BOOLEAN LANGUAGE sql STABLE
  SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (SELECT 1 FROM public."User" u WHERE u.id = operations_monitor_actor() AND u.active AND u.role IN ('CEO', 'OWNER', 'COO'));
$$;
CREATE OR REPLACE FUNCTION operations_monitor_batch_visible(target_batch UUID) RETURNS BOOLEAN LANGUAGE sql STABLE
  SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public."User" actor JOIN public."Batch" b ON b.id = target_batch
    WHERE actor.id = operations_monitor_actor() AND actor.active
      AND (actor.role IN ('CEO', 'OWNER', 'COO', 'SYSTEM_ADMIN') OR (actor.role = 'OPERATIONS_COORDINATOR' AND EXISTS (
        SELECT 1 FROM public."Agent" agent
        JOIN public."User" account ON account."agentProfileId" = agent.id
        JOIN public."User" pioneer ON pioneer.id = account."supervisorId"
        WHERE agent.id = b."agentId" AND agent.active AND account.active AND pioneer.active
          AND account.role = 'AGENT' AND pioneer.role = 'PIONEER_AGENT' AND pioneer."supervisorId" = actor.id
      )))
  );
$$;
