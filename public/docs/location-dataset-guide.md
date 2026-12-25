# Uploading the deep-tier network

The deep-tier network is the companies behind your suppliers. It feeds the page Firm-Level and no
simulation. This is the short version; the full pages are in the manual of this app, at
/docs/deep-tier-nodes and /docs/deep-tier-edges.

## Steps

1. Prepare two files. The nodes file has one row per company. The edges file has one row per
   connection between two companies.
2. Under Upload Format choose CSV Files. Choose the nodes file first, then the edges file.
3. Choose Upload Network Data. Both files are stored at once, without a review. The panel closes
   without a message, and the badges Deep Nodes and Deep Edges on the project card turn green.

## How the files must look

- Commas stand between the columns, and decimals have a point.
- The column names in the first line are written exactly as in the template.
- Nodes: uid is required, and each uid may appear only once. depth is 0 for your plant, 1 for a
  direct supplier, 2 for the supplier behind it, and so on.
- Edges: src_uid is the company nearer to you, and dst_uid the supplier behind it. Both must be uids
  from the nodes file.

These two files are stored without a check of their rows. Look at the network on the page
Firm-Level afterwards.

## To replace a network

Uploading a second time does not replace the first one. Under View data delete Deep Nodes and Deep
Edges, both of them, then upload both files again.
