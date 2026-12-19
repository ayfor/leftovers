# Leftovers

Welcome to Leftovers—an open source solution designed to streamline your grocery shopping and meal planning. This tool helps you manage grocery lists, recipes, and ingredients efficiently, empowering you to meal prep effectively, reduce food waste, and ultimately save time and money.

## Features

- **Grocery List Management:** Easily create, update, and organize your shopping lists.
- **Recipe Organization:** Store and categorize your favorite recipes for quick access.
- **Ingredient Tracking:** Monitor ingredients, including quantities and expiration dates.
- **Meal Prep Assistance:** Plan meals in advance to optimize ingredient usage and minimize waste.
- **User-Friendly Interface:** Enjoy a clean, intuitive design that simplifies daily meal planning.

## Development

Expo SDK 58 (expo-router, TypeScript) with a local Supabase stack. Needs Node 24 and Docker.

```bash
npm install
npm run db:start                  # local Supabase (API on 127.0.0.1:55321)
cp .env.example .env              # fill from `npx supabase status -o env`
npm run web                       # http://localhost:8081
npm run lint && npm run typecheck && npm test
```

The V1 contract is [docs/v1-spec.md](docs/v1-spec.md); agent and contributor conventions are in [AGENTS.md](AGENTS.md).

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

## Contact

For questions, suggestions, or support, please open an issue on GitHub or contact me through my website at [twinsprucestudio.com](https://twinsprucestudio.com/#contact-heading)

---

Happy meal prepping and enjoy a more organized, waste-free kitchen!
