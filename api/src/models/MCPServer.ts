import {
  AllowNull,
  Column,
  DataType,
  Default,
  Model,
  PrimaryKey,
  Table,
} from "@canmingir/link-express/sequelize";

import type { EnvironmentVariableDeclaration } from "../lib/environments";

@Table({
  tableName: "MCPServer",
  timestamps: false,
  underscored: true,
})
class MCPServer extends Model {
  @PrimaryKey
  @Column(DataType.STRING)
  declare id: string;

  @AllowNull(false)
  @Column(DataType.UUID)
  declare mcpProviderId: string;

  @AllowNull(true)
  @Column(DataType.TEXT)
  declare description: string | null;

  @AllowNull(true)
  @Column(DataType.STRING)
  declare icon: string | null;

  @Default([])
  @AllowNull(false)
  @Column(DataType.JSONB)
  declare environmentVariables: EnvironmentVariableDeclaration[];
}

export default MCPServer;
