#include <stdbool.h>
#include <stdio.h>
#include <string.h>

static const char *DB_PATH = "kv.db";

#define ARENA_SIZE (1024 * 1024)
// Keys and values must not contain spaces or newlines
#define MAX_KEY_SIZE 256
#define MAX_VALUE_SIZE 256
#define SCAN_FORMAT "%255s %255s"

static char arena[ARENA_SIZE];
static size_t arena_used = 0;

static char *arena_alloc(size_t size) {
  if (arena_used + size > ARENA_SIZE)
    return NULL;
  char *ptr = arena + arena_used;
  arena_used += size;
  return ptr;
}

int main(int arg_count, char *arg_values[]) {
  {
    const char *program_usage = arg_values[0];
    if (arg_count < 2) {
      fprintf(stderr, "Usage: %s <get|set> ...\n", program_usage);
      return 1;
    }
  }

  const char *command = arg_values[1];

  if (strcmp(command, "get") == 0) {
    if (arg_count < 3) {
      fprintf(stderr, "Usage: %s get <key>\n", arg_values[0]);
      return 1;
    }
    // TODO: maybe warn if arg_count > 3?
    const char *key = arg_values[2];

    FILE *file = fopen(DB_PATH, "r");
    if (!file) {
      fprintf(stderr, "Key not found\n");
      return 1;
    }

    char *scanned_key = arena_alloc(MAX_KEY_SIZE);
    char *scanned_value = arena_alloc(MAX_VALUE_SIZE);
    char *found_value = arena_alloc(MAX_VALUE_SIZE);
    bool found = false;

    while (fscanf(file, SCAN_FORMAT, scanned_key, scanned_value) == 2) {
      if (strcmp(scanned_key, key) == 0) {
        strcpy(found_value, scanned_value);
        found = true;
      }
    }
    fclose(file);

    if (found) {
      printf("%s\n", found_value);
      return 0;
    }
    fprintf(stderr, "Key not found\n");
    return 1;

  } else if (strcmp(command, "set") == 0) {
    if (arg_count < 4) {
      fprintf(stderr, "Usage: %s set <key> <value>\n", arg_values[0]);
      return 1;
    }
    // TODO: maybe warn if arg_count > 4?
    const char *key = arg_values[2];
    const char *value = arg_values[3];
    if (strlen(key) >= MAX_KEY_SIZE) {
      fprintf(stderr, "Key too long (max %d characters)\n", MAX_KEY_SIZE - 1);
      return 1;
    }
    if (strlen(value) >= MAX_VALUE_SIZE) {
      fprintf(stderr, "Value too long (max %d characters)\n",
              MAX_VALUE_SIZE - 1);
      return 1;
    }
    FILE *file = fopen(DB_PATH, "a");
    if (!file) {
      perror("fopen");
      return 1;
    }
    fprintf(file, "%s %s\n", key, value);
    fclose(file);
    return 0;
  } else {
    fprintf(stderr, "Unknown command: %s\n", command);
    return 1;
  }
}
