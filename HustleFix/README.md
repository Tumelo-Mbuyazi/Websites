# HustleFix

HustleFix helps people in Mbombela compare local jobs by what they can earn after travel and supplies. The working web demo uses JavaScript and Supabase.

## Mobile design concept

[![HustleFix mobile concepts for estimating earnings, finding nearby work and reviewing a gardening job](screens/cover.webp)](https://tumelo-mbuyazi.github.io/Websites/HustleFix/preview/)

[View all six mockups](https://tumelo-mbuyazi.github.io/Websites/HustleFix/preview/) · [Open the job board](https://tumelo-mbuyazi.github.io/Websites/HustleFix/#browse)

The mobile designs follow a sample gardening job from discovery to a practice application. The web demo lets you try the calculation and manage sample applications.

[Jobs near you](screens/browse.webp) · [Job details](screens/detail.webp) · [Earnings estimate](screens/estimate.webp) · [Saved jobs](screens/saved.webp) · [Review an application](screens/apply.webp) · [My jobs](screens/dashboard.webp)

## Try the example

1. Choose **Gardening** and open **Garden tidy-up** in Kamagugu.
2. Close the listing and select **Estimate my earnings**.
3. Enter R480 for the budget, R120 for materials and travel, and 3 hours including travel.
4. Check the result of **R360 after costs** or **R120 per hour before tax**.

## How the demo works

The [job board](board.js) filters listings, saves jobs and calculates earnings. Guest activity stays in the browser. Signed-in members can manage shared posts and applications. Use fictional details for testing.

[Project setup](../README.md#local-development) · [Database policies](../database/portfolio.sql) · [Design credits](../docs/development.md#type-and-images)
