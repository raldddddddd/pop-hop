CREATE TABLE "AppState" (
  "id" INTEGER NOT NULL,
  "data" JSONB NOT NULL,
  CONSTRAINT "AppState_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StoredFile" (
  "key" TEXT NOT NULL,
  "data" BYTEA NOT NULL,
  CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("key")
);
