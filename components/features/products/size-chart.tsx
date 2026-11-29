import { type SizeChart } from '@/lib/content/size-charts';

/**
 * The shop's measurement table, drawn.
 *
 * WHY THIS IS NO LONGER A DIALOG. It was one, and the argument for it was sound at the time:
 * inline, a six-column table pushed the price and the contact button below the fold on a phone
 * for every visitor, including the ones who never wanted it. What changed is the page. The
 * product page was rebuilt to the structure of the reference shop the owner pointed at, and
 * that page carries the guide as an accordion in the detail column — collapsible, so a visitor
 * who does not want it pays one line of height for it rather than a screen, which is what the
 * modal was protecting them from. With an accordion there, a modal as well would be two
 * affordances for one table, and the one with a focus trap, a scroll lock and a scrim is the
 * expensive one. So the trigger, the dialog, the trap and its 90-line effect are gone, and
 * `product-details.tsx` renders the table below a disclosure button. The "Size guide" link at
 * the top of the size row opens that same accordion and scrolls to it; it does not open a
 * second copy.
 *
 * WHY THE TABLE SCROLLS SIDEWAYS RATHER THAN WRAPPING. A chart can be "Size / Bust / Waist /
 * Hip / Shoulder / Length" — six columns at 390px is 65px each, which turns "34–36" into two
 * lines and a column heading into four. A measurement table is read by scanning along a row, so
 * the cells keep their width, stay on one line, and the table scrolls inside its own box. The
 * page itself never scrolls sideways, and a line under the table says so on small screens where
 * the overflow is not otherwise obvious.
 *
 * WHO ELSE RENDERS IT. The portal's size-chart editor (`app/dashboard/size-charts/page.tsx`)
 * uses this component for its live preview. A preview built from its own markup is a preview
 * that can disagree with the shop — the one thing a preview must never do — so there is exactly
 * one implementation of a drawn chart and both callers use it.
 *
 * STOREFRONT LANGUAGE, NOT THE PORTAL'S. Plain Tailwind and the same grey scale as the rest of
 * the product page. None of `components/admin/styles.ts` belongs here: those tokens resolve
 * against custom properties scoped to the portal shell and would come out as nothing on a shop
 * page.
 *
 * IT DOES NOT DECIDE WHETHER IT SHOULD BE SHOWN. A chart with headings and no rows is a chart
 * someone is still writing, and the old dialog checked `chartHasRows` itself before drawing its
 * trigger. That check now lives in `app/product/[id]/page.tsx`, which resolves the chart in the
 * first place and passes null for an unusable one — so by the time anything reaches this
 * component there are rows to draw, and no caller renders an empty table.
 */
export function SizeChartTable({ chart }: { chart: SizeChart }) {
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-gray-300 bg-gray-50">
              {chart.columns.map((column, index) => (
                <th
                  key={index}
                  scope="col"
                  className="px-4 py-2.5 text-xs font-semibold tracking-[0.08em] whitespace-nowrap text-gray-600 uppercase"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chart.rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-b border-gray-200 last:border-b-0">
                {row.map((value, cellIndex) => (
                  /*
                   * The first cell of each row is the row's header — the size name — so it is a
                   * `<th scope="row">`. A screen reader then announces "XL, Bust, 42" instead of
                   * reading forty loose numbers, which is the difference between a usable table
                   * and an unusable one.
                   */
                  <CellTag
                    key={cellIndex}
                    header={cellIndex === 0}
                    className={
                      cellIndex === 0
                        ? 'px-4 py-2.5 font-medium whitespace-nowrap text-gray-900'
                        : 'px-4 py-2.5 whitespace-nowrap text-gray-700'
                    }
                  >
                    {value}
                  </CellTag>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {chart.columns.length > 3 ? (
        <p className="mt-2 text-xs text-gray-500 sm:hidden">
          Scroll the table sideways for the remaining columns.
        </p>
      ) : null}

      {chart.note ? (
        <p className="mt-4 text-sm leading-relaxed whitespace-pre-line text-gray-600">
          {chart.note}
        </p>
      ) : null}
    </div>
  );
}

/** `<th scope="row">` or `<td>`, chosen by position. See the comment at the call site. */
function CellTag({
  header,
  className,
  children,
}: {
  header: boolean;
  className: string;
  children: React.ReactNode;
}) {
  if (header) {
    return (
      <th scope="row" className={className}>
        {children}
      </th>
    );
  }
  return <td className={className}>{children}</td>;
}
