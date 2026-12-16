"use client";

import CollectionTrend from "@/app/system/_role-designs/coo/components/charts/CollectionTrend";

import Select from "@/app/system/_role-designs/coo/components/Select";
import { Calendar } from "@/app/system/_role-designs/coo/components/SolarIcons";
import type { ChartMonths } from "@freshphones/contracts";
import { reportingDate } from "@/lib/executive-overview";
import { useLiveRecords } from "@/lib/useLiveRecords";
import { useExecutiveCharts } from "@/app/system/useExecutiveCharts";
import { CollectionsPending } from "@/app/system/_role-designs/coo/app/system/coo-dashboard/CooLoading";
import styles from "@/app/system/_role-designs/coo/app/system/coo-dashboard/coo-dashboard.module.css";

function CooCollectionsView({
  data,
  pending,
  error,
  months,
  selectMonths,
  refresh,
}: ReturnType<typeof useExecutiveCharts>) {
  return (
    <section
      className={`${styles.panel} ${styles.collections}`}
      aria-labelledby="staff-collections-title"
      aria-busy={pending}
    >
      <header className={styles.panelHeader}>
        <div>
          <h3 id="staff-collections-title">Monthly collections</h3>
          <p>
            {data
              ? `${reportingDate(data.dateFrom)} – ${reportingDate(data.dateTo)}`
              : `Last ${months} months`}{" "}
            · PHP
          </p>
        </div>
        <div className={styles.period}>
          <span id="coo-collection-period-label" className="sr-only">
            Collection period
          </span>
          <Calendar className={styles.periodIcon} />
          <Select
            id="coo-collection-period"
            labelId="coo-collection-period-label"
            value={String(months)}
            onValueChange={(value) => {
              return selectMonths(Number(value) as ChartMonths);
            }}
            options={[3, 6, 12].map((value) => {
              return { value: String(value), label: `Last ${value} months` };
            })}
            animate
            fitViewport
          />
        </div>
      </header>
      {error ? (
        <div className={styles.error} role="alert">
          <p>{error}</p>
          <button type="button" onClick={refresh}>
            Try again
          </button>
        </div>
      ) : data ? (
        <CollectionTrend data={data} />
      ) : (
        <CollectionsPending months={months} />
      )}
    </section>
  );
}

function LiveCooCollections() {
  const state = useExecutiveCharts();

  useLiveRecords(state.refresh);

  return <CooCollectionsView {...state} />;
}

export default function CooCollections({
  loading = false,
}: {
  loading?: boolean;
}) {
  return loading ? (
    <CooCollectionsView
      data={null}
      pending
      error={null}
      months={6}
      selectMonths={() => {}}
      refresh={async () => {}}
    />
  ) : (
    <LiveCooCollections />
  );
}
