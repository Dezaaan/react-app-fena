import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { LOAD_TIMEOUT, renderApp } from "@/test/utils";

// The Products page on the real route tree, against the mock backend's 45
// products: 8 from the seed data (one in each special case), then
// "Sample Product 01" to "Sample Product 37".

const status = () => screen.getByRole("status");

const openProducts = async (path = "/products") => {
  const router = renderApp(path);
  await screen.findByRole("table", { name: "Products" }, LOAD_TIMEOUT);
  return router;
};

const dataRows = () => screen.getAllByRole("row").slice(2); // the header rows

const names = () =>
  dataRows().map((row) => within(row).getAllByRole("cell")[0].textContent);

/** The cells of the row whose name is `name`, by column header. */
const rowOf = (name: string) => {
  const row = dataRows().find(
    (candidate) =>
      within(candidate).getAllByRole("cell")[0].textContent === name,
  );
  if (!row) throw new Error(`No row for ${name}`);

  const [, description, category, gbp, eur, stock] = within(row)
    .getAllByRole("cell")
    .map((cell) => cell.textContent);
  return { description, category, gbp, eur, stock };
};

const columnHeader = (label: string) =>
  screen
    .getAllByRole("columnheader")
    .find((header) => header.textContent?.startsWith(label))!;

describe("Products page", () => {
  it("is linked from the main navigation", async () => {
    renderApp("/");

    await userEvent.click(
      await screen.findByRole("link", { name: "Products" }, LOAD_TIMEOUT),
    );

    expect(
      await screen.findByRole("table", { name: "Products" }, LOAD_TIMEOUT),
    ).toBeInTheDocument();
  });

  it("shows the first page by name, with a total and page links", async () => {
    await openProducts();

    expect(status()).toHaveTextContent("Showing 1–20 of 45 products");
    expect(names().slice(0, 3)).toEqual([
      "Bluetooth Speaker",
      "Desk Lamp",
      "Mechanical Keyboard",
    ]);
    expect(screen.getByRole("table")).toHaveAttribute("aria-rowcount", "47");
    expect(screen.getByRole("link", { name: "Page 3" })).toBeInTheDocument();
    expect(screen.getByText("Prices exclude VAT.")).toBeInTheDocument();
  });

  it("formats prices and says when a product isn't sold in a currency", async () => {
    await openProducts();

    expect(rowOf("Desk Lamp")).toMatchObject({
      category: "None",
      gbp: "£29.99",
      eur: "€34.99",
    });
    expect(rowOf("Bluetooth Speaker")).toMatchObject({
      category: "Electronics",
      gbp: "Not sold",
      eur: "€69.99",
    });
  });

  it("tells backorders apart from sold-out products", async () => {
    await openProducts("/products?category=furniture&pageSize=50");

    expect(rowOf("Oak Dining Table").stock).toBe("4");
    expect(rowOf("Three-Seater Sofa").stock).toBe("0Backorder");
    expect(rowOf("Walnut Bookshelf").stock).toBe("0Sold out");
  });

  it("shows oversold stock below zero", async () => {
    await openProducts("/products?search=keyboard");

    expect(rowOf("Mechanical Keyboard").stock).toBe("-3Backorder");
  });

  it("goes to another page with a link", async () => {
    const router = await openProducts();

    await userEvent.click(screen.getByRole("link", { name: "Page 3" }));

    await waitFor(() =>
      expect(status()).toHaveTextContent("Showing 41–45 of 45 products"),
    );
    expect(router.state.location.search).toBe("?page=3");
    expect(names()).toEqual([
      "Sample Product 37",
      "Three-Seater Sofa",
      "Wall Clock",
      "Walnut Bookshelf",
      "Wireless Headphones",
    ]);
  });

  it("filters by category and still counts", async () => {
    const router = await openProducts("/products?page=2");

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Filter by Category" }),
      "No category",
    );

    // Desk Lamp, Wall Clock and 12 generated products.
    await waitFor(() => expect(status()).toHaveTextContent(/^14 products$/));
    expect(router.state.location.search).toBe("?category=none");
  });

  it("filters the stock column by availability", async () => {
    const router = await openProducts();

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Filter by In stock" }),
      "Backorder",
    );

    await waitFor(() => expect(status()).toHaveTextContent(/^3 products$/));
    expect(router.state.location.search).toBe("?availability=backorder");
    expect(names()).toEqual([
      "Mechanical Keyboard",
      "Sample Product 01",
      "Three-Seater Sofa",
    ]);

    // "All" clears the filter.
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Filter by In stock" }),
      "All",
    );

    await waitFor(() =>
      expect(status()).toHaveTextContent("Showing 1–20 of 45 products"),
    );
    expect(router.state.location.search).toBe("");
  });

  it("shows the filters from the URL in the header", async () => {
    await openProducts("/products?category=furniture&availability=sold_out");

    expect(
      screen.getByRole("combobox", { name: "Filter by Category" }),
    ).toHaveValue("furniture");
    expect(
      screen.getByRole("combobox", { name: "Filter by In stock" }),
    ).toHaveValue("sold_out");
    expect(names()).toEqual(["Walnut Bookshelf"]);
  });

  it("filters by name on the server, without a total", async () => {
    const router = await openProducts();

    await userEvent.type(
      screen.getByRole("searchbox", { name: "Filter by Name" }),
      "sample product 3",
    );

    // "Sample Product 30" to "Sample Product 37".
    await waitFor(() => expect(status()).toHaveTextContent(/^8 products$/));
    expect(router.state.location.search).toBe("?name=sample+product+3");
  });

  it("filters by description only", async () => {
    const router = await openProducts();

    await userEvent.type(
      screen.getByRole("searchbox", { name: "Filter by Description" }),
      "made to order",
    );

    await waitFor(() => expect(status()).toHaveTextContent(/^1 product$/));
    expect(names()).toEqual(["Three-Seater Sofa"]);
    expect(router.state.location.search).toBe("?description=made+to+order");
  });

  it("sorts by stock, then reverses on the second click", async () => {
    const router = await openProducts();

    await userEvent.click(within(columnHeader("In stock")).getByRole("button"));

    await waitFor(() =>
      expect(columnHeader("In stock")).toHaveAttribute(
        "aria-sort",
        "ascending",
      ),
    );
    expect(router.state.location.search).toBe("?sortBy=inStock&sortOrder=asc");
    await waitFor(() => expect(names()[0]).toBe("Mechanical Keyboard"));

    await userEvent.click(within(columnHeader("In stock")).getByRole("button"));

    // 39 in stock, the most of any product.
    await waitFor(() => expect(names()[0]).toBe("Sample Product 18"));
  });

  it("pages through search results with Next, by cursor", async () => {
    const router = await openProducts("/products?search=sample");

    // 37 matches: not counted, so no page numbers past this one.
    expect(status()).toHaveTextContent(/^Showing 1–20 products$/);
    expect(screen.queryByRole("link", { name: "Page 2" })).toBeNull();

    await userEvent.click(screen.getByRole("link", { name: "Next" }));

    await waitFor(() =>
      expect(status()).toHaveTextContent("Showing 17 more products"),
    );
    expect(router.state.location.search).toMatch(
      /^\?search=sample&cursor=[\w-]+$/,
    );
    expect(names()[0]).toBe("Sample Product 21");
  });

  it("starts from the first page when the URL's cursor is rejected", async () => {
    // The URL looks like a cursor, but the server can't read it.
    const router = await openProducts("/products?category=none&cursor=bm9wZQ");

    expect(router.state.location.search).toBe("?category=none");
    expect(status()).toHaveTextContent(/^14 products$/);
  });
});
