package tela;

public class TelaDemanda extends javax.swing.JFrame {

    public TelaDemanda() {
        initComponents();
    }

    @SuppressWarnings("unchecked")
    private void initComponents() {

        buttonGroupRequisitada = new javax.swing.ButtonGroup();
        buttonGroupTipo = new javax.swing.ButtonGroup();
        jMenuBar1 = new javax.swing.JMenuBar();
        jMenu1 = new javax.swing.JMenu();
        jPanelForm = new javax.swing.JPanel();
        txtNumeroDemanda = new javax.swing.JTextField();
        rbReqSim = new javax.swing.JRadioButton();
        rbReqNao = new javax.swing.JRadioButton();
        rbTipoA = new javax.swing.JRadioButton();
        rbTipoB = new javax.swing.JRadioButton();
        cbRequisitante = new javax.swing.JComboBox<>();
        cbDelegacia = new javax.swing.JComboBox<>();
        cbEncaminhar = new javax.swing.JComboBox<>();
        cbDocumento = new javax.swing.JComboBox<>();
        txtNumeroDocumento = new javax.swing.JTextField();
        cbProcedimento = new javax.swing.JComboBox<>();
        txtNumeroProcedimento = new javax.swing.JTextField();
        txtDataDocumento = new javax.swing.JTextField();
        txtDataRecebimento = new javax.swing.JTextField();
        txtDataPericia = new javax.swing.JTextField();
        txtDataEntrega = new javax.swing.JTextField();
        txtEndereco = new javax.swing.JTextArea();
        txtObserva = new javax.swing.JTextArea();
        txtObjeto = new javax.swing.JTextArea();
        jScrollPane1 = new javax.swing.JScrollPane();
        jTable1 = new javax.swing.JTable();

        setDefaultCloseOperation(javax.swing.WindowConstants.EXIT_ON_CLOSE);
        setTitle("Cadastro de Demanda");

        jMenu1.setText("Cadastrar");
        jMenuBar1.add(jMenu1);
        setJMenuBar(jMenuBar1);

        buttonGroupRequisitada.add(rbReqSim);
        rbReqSim.setText("Sim");

        buttonGroupRequisitada.add(rbReqNao);
        rbReqNao.setText("Não");

        buttonGroupTipo.add(rbTipoA);
        rbTipoA.setText("Tipo A");

        buttonGroupTipo.add(rbTipoB);
        rbTipoB.setText("Tipo B");

        cbRequisitante.setModel(new javax.swing.DefaultComboBoxModel<>(new String[] { "Selecione" }));
        cbDelegacia.setModel(new javax.swing.DefaultComboBoxModel<>(new String[] { "Selecione" }));
        cbEncaminhar.setModel(new javax.swing.DefaultComboBoxModel<>(new String[] { "Selecione" }));
        cbDocumento.setModel(new javax.swing.DefaultComboBoxModel<>(new String[] { "Selecione" }));
        cbProcedimento.setModel(new javax.swing.DefaultComboBoxModel<>(new String[] { "Selecione" }));

        txtEndereco.setRows(3);
        txtObserva.setRows(3);
        txtObjeto.setRows(3);

        jTable1.setModel(new javax.swing.table.DefaultTableModel(
            new Object [][] {},
            new String [] {
                "Demanda", "Requisitante", "Delegacia", "Documento", "Data", "Status"
            }
        ));
        jScrollPane1.setViewportView(jTable1);

        javax.swing.GroupLayout jPanelFormLayout = new javax.swing.GroupLayout(jPanelForm);
        jPanelForm.setLayout(jPanelFormLayout);
        jPanelFormLayout.setHorizontalGroup(
            jPanelFormLayout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addComponent(jScrollPane1, javax.swing.GroupLayout.DEFAULT_SIZE, 900, Short.MAX_VALUE)
        );
        jPanelFormLayout.setVerticalGroup(
            jPanelFormLayout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(jPanelFormLayout.createSequentialGroup()
                .addGap(350, 350, 350)
                .addComponent(jScrollPane1, javax.swing.GroupLayout.PREFERRED_SIZE, 200, javax.swing.GroupLayout.PREFERRED_SIZE))
        );

        getContentPane().add(jPanelForm);
        pack();
        setLocationRelativeTo(null);
    }

    public static void main(String args[]) {
        java.awt.EventQueue.invokeLater(() -> new TelaDemanda().setVisible(true));
    }

    private javax.swing.ButtonGroup buttonGroupRequisitada;
    private javax.swing.ButtonGroup buttonGroupTipo;
    private javax.swing.JComboBox<String> cbDelegacia;
    private javax.swing.JComboBox<String> cbDocumento;
    private javax.swing.JComboBox<String> cbEncaminhar;
    private javax.swing.JComboBox<String> cbProcedimento;
    private javax.swing.JComboBox<String> cbRequisitante;
    private javax.swing.JMenu jMenu1;
    private javax.swing.JMenuBar jMenuBar1;
    private javax.swing.JPanel jPanelForm;
    private javax.swing.JScrollPane jScrollPane1;
    private javax.swing.JTable jTable1;
    private javax.swing.JRadioButton rbReqNao;
    private javax.swing.JRadioButton rbReqSim;
    private javax.swing.JRadioButton rbTipoA;
    private javax.swing.JRadioButton rbTipoB;
    private javax.swing.JTextField txtDataDocumento;
    private javax.swing.JTextField txtDataEntrega;
    private javax.swing.JTextField txtDataPericia;
    private javax.swing.JTextField txtDataRecebimento;
    private javax.swing.JTextArea txtEndereco;
    private javax.swing.JTextField txtNumeroDemanda;
    private javax.swing.JTextField txtNumeroDocumento;
    private javax.swing.JTextField txtNumeroProcedimento;
    private javax.swing.JTextArea txtObjeto;
    private javax.swing.JTextArea txtObserva;
}
