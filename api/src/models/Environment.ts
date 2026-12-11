import {
  AllowNull,
  Column,
  DataType,
  Default,
  Model,
  PrimaryKey,
  Table,
} from "@canmingir/link-express/sequelize";

import type { EnvironmentVariable } from "../lib/environments";

@Table({
  tableName: "Environment",
  timestamps: false,
  underscored: true,
})
class Environment extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @AllowNull(false)
  @Column(DataType.UUID)
  declare teamId: string;

  @Default("No environment")
  @AllowNull(false)
  @Column(DataType.STRING)
  declare name: string;

  @Default(false)
  @AllowNull(false)
  @Column(DataType.BOOLEAN)
  declare isDefault: boolean;

  @Default([])
  @AllowNull(false)
  @Column(DataType.JSONB)
  declare variables: EnvironmentVariable[];

  @AllowNull(false)
  @Default(DataType.NOW)
  @Column(DataType.DATE)
  declare createdAt: Date;
}

export default Environment;
