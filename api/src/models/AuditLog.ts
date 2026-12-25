import {
  AllowNull,
  Column,
  DataType,
  Default,
  Model,
  PrimaryKey,
  Table,
} from "@canmingir/link-express/sequelize";

@Table({
  tableName: "AuditLog",
  timestamps: false,
  underscored: true,
})
class AuditLog extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @AllowNull(true)
  @Column(DataType.STRING)
  declare actor: string | null;

  @AllowNull(false)
  @Column(DataType.STRING)
  declare category: string;

  @AllowNull(false)
  @Column(DataType.STRING)
  declare action: string;

  @AllowNull(true)
  @Column(DataType.STRING)
  declare environment: string | null;

  @AllowNull(true)
  @Column(DataType.JSON)
  declare details: { label: string; value: string | null }[] | null;

  @AllowNull(true)
  @Column(DataType.UUID)
  declare teamId: string | null;

  @AllowNull(false)
  @Default(DataType.NOW)
  @Column(DataType.DATE)
  declare createdAt: Date;
}

export default AuditLog;
