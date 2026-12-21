/**
 * The admin named by `ADMIN_EMAIL` (ADR-019). Compared case-insensitively with the email Google
 * verified at the user's last sign-in. Only admin setup uses it: no request compares emails.
 */
export class AdminEmail {
  private constructor(private readonly value: string | null) {}

  /** From the setting; blank or missing means there is no admin. */
  static of(setting: string | null | undefined): AdminEmail {
    const value = setting?.trim().toLowerCase();
    return new AdminEmail(value ? value : null);
  }

  static none(): AdminEmail {
    return new AdminEmail(null);
  }

  get isSet(): boolean {
    return this.value !== null;
  }

  /** The normalised address, for looking the admin up. Null when there is no admin. */
  get address(): string | null {
    return this.value;
  }

  matches(email: string): boolean {
    return this.value !== null && email.trim().toLowerCase() === this.value;
  }
}
