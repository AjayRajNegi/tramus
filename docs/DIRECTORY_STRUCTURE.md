Directory structure:
└── ajayrajnegi-tramus/
    ├── README.md
    ├── biome.json
    ├── package.json
    ├── TODO.md
    ├── turbo.json
    ├── .npmrc
    ├── apps/
    │   ├── extension/
    │   │   ├── package.json
    │   │   ├── tsconfig.json
    │   │   ├── wxt.config.ts
    │   │   ├── components/
    │   │   │   └── counter.ts
    │   │   ├── entrypoints/
    │   │   │   ├── background.ts
    │   │   │   ├── content.ts
    │   │   │   └── popup/
    │   │   │       ├── index.html
    │   │   │       ├── main.ts
    │   │   │       └── style.css
    │   │   └── utils/
    │   │       ├── app-origin.ts
    │   │       └── execute.ts
    │   ├── server/
    │   │   ├── README.md
    │   │   ├── index.ts
    │   │   ├── package.json
    │   │   └── tsconfig.json
    │   ├── test-server/
    │   │   ├── README.md
    │   │   ├── index.ts
    │   │   ├── package.json
    │   │   └── tsconfig.json
    │   └── web/
    │       ├── README.md
    │       ├── components.json
    │       ├── next.config.ts
    │       ├── package.json
    │       ├── postcss.config.mjs
    │       ├── tsconfig.json
    │       ├── app/
    │       │   ├── globals.css
    │       │   ├── layout.tsx
    │       │   ├── (public)/
    │       │   │   ├── layout.tsx
    │       │   │   └── page.tsx
    │       │   ├── canvas/
    │       │   │   ├── layout.tsx
    │       │   │   └── page.tsx
    │       │   ├── editor/
    │       │   │   ├── layout.tsx
    │       │   │   └── page.tsx
    │       │   └── w/
    │       │       ├── layout.tsx
    │       │       ├── page.tsx
    │       │       └── [workspaceId]/
    │       │           ├── layout.tsx
    │       │           ├── page.tsx
    │       │           └── [scenarioId]/
    │       │               ├── layout.tsx
    │       │               ├── page.tsx
    │       │               └── [endpointId]/
    │       │                   ├── layout.tsx
    │       │                   └── page.tsx
    │       ├── components/
    │       │   ├── layout/
    │       │   │   ├── footer.tsx
    │       │   │   ├── header.tsx
    │       │   │   ├── mode-toggle.tsx
    │       │   │   ├── bar/
    │       │   │   │   ├── app-sidebar.tsx
    │       │   │   │   ├── extension-status.tsx
    │       │   │   │   ├── fork-scenario-button.tsx
    │       │   │   │   └── topbar.tsx
    │       │   │   └── editor-shell/
    │       │   │       ├── editor-shell.tsx
    │       │   │       ├── endpoint-bar.tsx
    │       │   │       ├── request/
    │       │   │       │   ├── auth-editor.tsx
    │       │   │       │   ├── body-editor.tsx
    │       │   │       │   ├── form-data-editor.tsx
    │       │   │       │   ├── key-value-editor.tsx
    │       │   │       │   ├── key-value-row.tsx
    │       │   │       │   ├── request-page.tsx
    │       │   │       │   └── url-bar.tsx
    │       │   │       ├── response/
    │       │   │       │   └── response-pane.tsx
    │       │   │       └── sidebar/
    │       │   │           ├── endpoint-leftbar.tsx
    │       │   │           └── endpoint-rightbar.tsx
    │       │   └── ui/
    │       │       ├── alert.tsx
    │       │       ├── badge.tsx
    │       │       ├── breadcrumb.tsx
    │       │       ├── button-group.tsx
    │       │       ├── button.tsx
    │       │       ├── card.tsx
    │       │       ├── checkbox.tsx
    │       │       ├── dialog.tsx
    │       │       ├── dropdown-menu.tsx
    │       │       ├── field.tsx
    │       │       ├── input.tsx
    │       │       ├── label.tsx
    │       │       ├── resizable.tsx
    │       │       ├── scroll-area.tsx
    │       │       ├── select.tsx
    │       │       ├── separator.tsx
    │       │       ├── sheet.tsx
    │       │       ├── sidebar.tsx
    │       │       ├── skeleton.tsx
    │       │       ├── sonner.tsx
    │       │       ├── tabs.tsx
    │       │       ├── textarea.tsx
    │       │       └── tooltip.tsx
    │       ├── docs/
    │       │   └── react-query-caching-optimization.md
    │       ├── hooks/
    │       │   └── use-mobile.ts
    │       ├── lib/
    │       │   ├── constants.ts
    │       │   ├── extension.ts
    │       │   ├── utils.ts
    │       │   ├── actions/
    │       │   │   └── dal.ts
    │       │   ├── extension/
    │       │   │   └── client.ts
    │       │   ├── helper/
    │       │   │   ├── build-multipart.ts
    │       │   │   ├── http-response-builder.ts
    │       │   │   └── canvas/
    │       │   │       ├── edges/
    │       │   │       │   └── index.ts
    │       │   │       └── nodes/
    │       │   │           ├── index.ts
    │       │   │           └── PositionLoggerNode.tsx
    │       │   ├── query/
    │       │   │   └── get-query-client.ts
    │       │   ├── request/
    │       │   │   └── send-request.ts
    │       │   └── store/
    │       │       └── w/
    │       │           ├── demo.ts
    │       │           ├── graph.ts
    │       │           ├── helpers.ts
    │       │           ├── ops.ts
    │       │           ├── response.store.types.ts
    │       │           ├── selectors.ts
    │       │           ├── storage.ts
    │       │           ├── tab.store.types.ts
    │       │           ├── types.ts
    │       │           ├── workspace.store.ts
    │       │           └── slices/
    │       │               ├── canvas.slice.ts
    │       │               ├── editor.slice.ts
    │       │               ├── registry.slice.ts
    │       │               ├── request.slice.ts
    │       │               └── scenario.slice.ts
    │       └── provider/
    │           ├── QueryProvider.tsx
    │           └── theme-provider.tsx
    ├── docs/
    │   ├── ARCHITECTURE.md
    │   ├── DATABASE_SCHEMA.md
    │   ├── project-requirement.md
    │   ├── PROJECT_REQUIREMENTS.md
    │   ├── TODO.md
    │   └── Tramus Interceptor Implementation Plan.md
    ├── packages/
    │   ├── db/
    │   │   ├── README.md
    │   │   ├── index.ts
    │   │   ├── package.json
    │   │   ├── prisma7.config.ts
    │   │   ├── tsconfig.json
    │   │   └── prisma/
    │   │       ├── schema.prisma
    │   │       ├── seed.ts
    │   │       └── migrations/
    │   │           ├── migration_lock.toml
    │   │           ├── 20260917050233_init/
    │   │           │   └── migration.sql
    │   │           ├── 20260919050214_mapped_the_models/
    │   │           │   └── migration.sql
    │   │           └── 20260922193615_mvp_schema/
    │   │               └── migration.sql
    │   ├── protocol/
    │   │   ├── README.md
    │   │   ├── index.ts
    │   │   ├── package.json
    │   │   └── tsconfig.json
    │   └── typescript-config/
    │       ├── base.json
    │       ├── nextjs.json
    │       ├── package.json
    │       └── react-library.json
    └── .github/
        ├── BRANCH_PROTECTION.md
        └── workflows/
            ├── build.yml
            ├── ci.yml
            ├── format.yml
            ├── lint.yml
            └── typecheck.yml