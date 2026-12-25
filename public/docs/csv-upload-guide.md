# Uploading a CSV file

This is the short version. The full page is in the manual of this app, at /docs/uploading-data.

## Steps

1. Choose the tab for your file: BOM, Inbound, Outbound or Item Master. Under Item Master also
   choose Materials, Products, Suppliers or Customers.
2. Choose Template. Keep its first line, delete the example rows and put your own below.
3. Save as CSV and choose the file in the panel. If a red box appears, correct the rows it names,
   save, and choose the file again.
4. Choose the green Upload button. A review opens. Nothing is stored yet.
5. Choose Promote. Now the rows are in your project. The panel closes without a message.

The Node List is different: it is stored at once, without a review.

## How the file must look

- The name ends in .csv, and the file holds one kind of data.
- The first line holds the column names, exactly as in the template, in small letters.
- Commas stand between the columns. A semicolon or a tab is refused.
- Decimals have a point: 20.5. Large numbers have no separator: 12000. Written as 12.000, twelve
  thousand is read as 12, without a message.
- Shares are written 0.2, not 20%. The one exception is sla_fill_floor_pct in the customers file:
  95 means 95%.
- Dates are written 2026-01-05.
- Units of time are day, week, month, quarter or year.
- There is no column project_id or plant_name. The project sets both.

## Good to know

- Spell a code the same way in every file, capital letters included. The upload does not compare
  the files with each other.
- Uploading a file again updates the rows it names and adds the new ones. It never deletes a row.
- Send complete rows. A blank cell can empty a value that is already stored.

## One page per file

The manual explains the columns of each file, with an example and the usual mistakes:

- BOM: /docs/bom-single-level or /docs/bom-multi-level
- Inbound: /docs/inbound-logistics
- Outbound: /docs/outbound-logistics
- Materials: /docs/materials
- Products: /docs/products
- Suppliers: /docs/suppliers
- Customers: /docs/customers
- Node List: /docs/node-list
- Units of time: /docs/units-and-time-periods
- Something went in wrong: /docs/correcting-data
