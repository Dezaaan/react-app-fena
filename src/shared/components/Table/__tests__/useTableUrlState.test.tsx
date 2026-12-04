import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { useTableUrlState } from "@/shared/components/Table/useTableUrlState";

const stateAt = (search: string) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[`/table${search}`]}>{children}</MemoryRouter>
  );

  return renderHook(
    () =>
      useTableUrlState({
        filterKeys: ["title"],
        defaultSort: { columnId: "createdAt", order: "asc" },
        defaultPageSize: 20,
        pageSizes: [20, 50],
      }),
    { wrapper },
  ).result.current;
};

describe("useTableUrlState", () => {
  it("reads the sort and page size from the URL", () => {
    const { sort, pageSize } = stateAt(
      "?sortBy=title&sortOrder=desc&pageSize=50",
    );

    expect(sort).toEqual({ columnId: "title", order: "desc" });
    expect(pageSize).toBe(50);
  });

  it.each(["banana", "ASC", ""])(
    "uses the default sort order for sortOrder=%s",
    (sortOrder) => {
      expect(stateAt(`?sortBy=title&sortOrder=${sortOrder}`).sort).toEqual({
        columnId: "title",
        order: "asc",
      });
    },
  );

  it.each(["-5", "30", "abc", "0"])(
    "uses the default page size for pageSize=%s",
    (pageSize) => {
      expect(stateAt(`?pageSize=${pageSize}`).pageSize).toBe(20);
    },
  );
});
